#!/bin/bash
# Creates the whole CloudOps stack. Run it in AWS CloudShell: bash create-aws.sh
# Without Multi-AZ:  MULTI_AZ=false bash create-aws.sh
set -euo pipefail
export AWS_DEFAULT_REGION=us-east-1

# Secrets are generated once and kept in Parameter Store
secret() {
  aws ssm get-parameter --name "/cloudops/$1" >/dev/null 2>&1 ||
    aws ssm put-parameter --name "/cloudops/$1" --type SecureString --value "$(openssl rand -hex $2)" >/dev/null
}
secret DB_PASSWORD 16
secret JWT_SECRET 32

VPC=$(aws ec2 describe-vpcs --filters Name=is-default,Values=true --query 'Vpcs[0].VpcId' --output text)
subnet() {
  aws ec2 describe-subnets --filters Name=vpc-id,Values=$VPC Name=availability-zone,Values=$1 Name=default-for-az,Values=true --query 'Subnets[0].SubnetId' --output text
}

cat > cloudops.yml << 'TEMPLATE'
AWSTemplateFormatVersion: '2010-09-09'
Description: CloudOps Manager - highly available stack

Parameters:
  VpcId: { Type: 'AWS::EC2::VPC::Id' }
  PublicA: { Type: 'AWS::EC2::Subnet::Id' }
  PublicB: { Type: 'AWS::EC2::Subnet::Id' }
  MultiAz: { Type: String, Default: 'true', AllowedValues: ['true', 'false'] }
  Ami:
    Type: AWS::SSM::Parameter::Value<AWS::EC2::Image::Id>
    Default: /aws/service/canonical/ubuntu/server/24.04/stable/current/amd64/hvm/ebs-gp3/ami-id

Resources:
  AlbSg:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Load balancer
      VpcId: !Ref VpcId
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 80, ToPort: 80, CidrIp: 0.0.0.0/0 }
        - { IpProtocol: tcp, FromPort: 4000, ToPort: 4000, CidrIp: 0.0.0.0/0 }
  AppSg:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: App servers
      VpcId: !Ref VpcId
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 3000, ToPort: 3000, SourceSecurityGroupId: !Ref AlbSg }
        - { IpProtocol: tcp, FromPort: 4000, ToPort: 4000, SourceSecurityGroupId: !Ref AlbSg }
  WorkerSg:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Worker with no inbound
      VpcId: !Ref VpcId
  DbSg:
    Type: AWS::EC2::SecurityGroup
    Properties:
      GroupDescription: Database
      VpcId: !Ref VpcId
      SecurityGroupIngress:
        - { IpProtocol: tcp, FromPort: 5432, ToPort: 5432, SourceSecurityGroupId: !Ref AppSg }
        - { IpProtocol: tcp, FromPort: 5432, ToPort: 5432, SourceSecurityGroupId: !Ref WorkerSg }
  PrivateRoutes:
    Type: AWS::EC2::RouteTable
    Properties: { VpcId: !Ref VpcId }
  PrivateA:
    Type: AWS::EC2::Subnet
    Properties: { VpcId: !Ref VpcId, CidrBlock: 172.31.200.0/24, AvailabilityZone: !Sub '${AWS::Region}a' }
  PrivateRouteA:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref PrivateA, RouteTableId: !Ref PrivateRoutes }
  PrivateB:
    Type: AWS::EC2::Subnet
    Properties: { VpcId: !Ref VpcId, CidrBlock: 172.31.201.0/24, AvailabilityZone: !Sub '${AWS::Region}b' }
  PrivateRouteB:
    Type: AWS::EC2::SubnetRouteTableAssociation
    Properties: { SubnetId: !Ref PrivateB, RouteTableId: !Ref PrivateRoutes }
  DbSubnets:
    Type: AWS::RDS::DBSubnetGroup
    Properties:
      DBSubnetGroupDescription: CloudOps private subnets
      SubnetIds: [!Ref PrivateA, !Ref PrivateB]
  Db:
    Type: AWS::RDS::DBInstance
    DeletionPolicy: Snapshot
    UpdateReplacePolicy: Snapshot
    Properties:
      Engine: postgres
      EngineVersion: '16'
      DBInstanceClass: db.t3.micro
      AllocatedStorage: '20'
      DBName: cloudops
      MasterUsername: cloudops
      MasterUserPassword: '{{resolve:ssm-secure:/cloudops/DB_PASSWORD}}'
      MultiAZ: !Ref MultiAz
      PubliclyAccessible: false
      StorageEncrypted: true
      BackupRetentionPeriod: 7
      DBSubnetGroupName: !Ref DbSubnets
      VPCSecurityGroups: [!Ref DbSg]
  Alb:
    Type: AWS::ElasticLoadBalancingV2::LoadBalancer
    Properties:
      Name: cloudops-alb
      Subnets: [!Ref PublicA, !Ref PublicB]
      SecurityGroups: [!Ref AlbSg]
  WebTargets:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties: { VpcId: !Ref VpcId, Port: 3000, Protocol: HTTP, HealthCheckPath: /login }
  WebListener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref Alb
      Port: 80
      Protocol: HTTP
      DefaultActions: [{ Type: forward, TargetGroupArn: !Ref WebTargets }]
  ApiTargets:
    Type: AWS::ElasticLoadBalancingV2::TargetGroup
    Properties: { VpcId: !Ref VpcId, Port: 4000, Protocol: HTTP, HealthCheckPath: /health }
  ApiListener:
    Type: AWS::ElasticLoadBalancingV2::Listener
    Properties:
      LoadBalancerArn: !Ref Alb
      Port: 4000
      Protocol: HTTP
      DefaultActions: [{ Type: forward, TargetGroupArn: !Ref ApiTargets }]
  AppTemplate:
    Type: AWS::EC2::LaunchTemplate
    Properties:
      LaunchTemplateData:
        ImageId: !Ref Ami
        InstanceType: t3.small
        IamInstanceProfile: { Name: LabInstanceProfile }
        NetworkInterfaces:
          - DeviceIndex: 0
            AssociatePublicIpAddress: true
            Groups: [!Ref AppSg]
        TagSpecifications:
          - ResourceType: instance
            Tags: [{ Key: Name, Value: cloudops-app }]
        UserData:
          Fn::Base64: !Sub |
            #!/bin/bash
            set -euo pipefail
            apt-get update
            apt-get install -y docker.io docker-compose-v2
            snap install aws-cli --classic
            mkdir -p /opt/cloudops && cd /opt/cloudops
            cat > docker-compose.yml << 'YML'
            services:
              api:
                image: ghcr.io/hanine12/cloudops-backend:latest
                restart: unless-stopped
                env_file: .env
                environment:
                  PORT: "4000"
                  METRICS_SIMULATION: "false"
                ports: ["4000:4000"]
              web:
                image: ghcr.io/hanine12/cloudops-frontend:latest
                restart: unless-stopped
                ports: ["3000:3000"]
            YML
            param() {
              /snap/bin/aws ssm get-parameter --region ${AWS::Region} --name "/cloudops/$1" --with-decryption --query Parameter.Value --output text
            }
            umask 077
            PASS=$(param DB_PASSWORD)
            JWT=$(param JWT_SECRET)
            echo "DATABASE_URL=postgresql://cloudops:$PASS@${Db.Endpoint.Address}:5432/cloudops?schema=public&sslmode=require" > .env
            echo "JWT_SECRET=$JWT" >> .env
            echo "FRONTEND_URL=http://${Alb.DNSName}" >> .env
            docker compose up -d
            cat > update.sh << 'SH'
            cd /opt/cloudops
            docker compose pull -q || exit 1
            new=$(docker images -q --no-trunc --filter 'reference=ghcr.io/hanine12/*:latest')
            [ "$new" = "$(cat .deployed 2>/dev/null)" ] && exit 0
            docker compose up -d && echo "$new" > .deployed && docker image prune -f
            SH
            echo '*/5 * * * * root flock -n /tmp/cloudops.lock bash /opt/cloudops/update.sh' > /etc/cron.d/cloudops
  WorkerTemplate:
    Type: AWS::EC2::LaunchTemplate
    Properties:
      LaunchTemplateData:
        ImageId: !Ref Ami
        InstanceType: t3.small
        IamInstanceProfile: { Name: LabInstanceProfile }
        NetworkInterfaces:
          - DeviceIndex: 0
            AssociatePublicIpAddress: true
            Groups: [!Ref WorkerSg]
        TagSpecifications:
          - ResourceType: instance
            Tags: [{ Key: Name, Value: cloudops-worker }]
        UserData:
          Fn::Base64: !Sub |
            #!/bin/bash
            set -euo pipefail
            apt-get update
            apt-get install -y docker.io docker-compose-v2
            snap install aws-cli --classic
            mkdir -p /opt/cloudops && cd /opt/cloudops
            cat > docker-compose.yml << 'YML'
            services:
              migrate:
                image: ghcr.io/hanine12/cloudops-backend:latest
                command: ["sh", "-c", "npx prisma migrate deploy && node docker/seed-if-empty.mjs"]
                env_file: .env
                restart: "no"
              worker:
                image: ghcr.io/hanine12/cloudops-backend:latest
                restart: unless-stopped
                env_file: .env
                environment:
                  METRICS_SIMULATION: "true"
                depends_on:
                  migrate:
                    condition: service_completed_successfully
            YML
            param() {
              /snap/bin/aws ssm get-parameter --region ${AWS::Region} --name "/cloudops/$1" --with-decryption --query Parameter.Value --output text
            }
            umask 077
            PASS=$(param DB_PASSWORD)
            JWT=$(param JWT_SECRET)
            echo "DATABASE_URL=postgresql://cloudops:$PASS@${Db.Endpoint.Address}:5432/cloudops?schema=public&sslmode=require" > .env
            echo "JWT_SECRET=$JWT" >> .env
            docker compose up -d
            cat > update.sh << 'SH'
            cd /opt/cloudops
            docker compose pull -q || exit 1
            new=$(docker images -q --no-trunc --filter 'reference=ghcr.io/hanine12/*:latest')
            [ "$new" = "$(cat .deployed 2>/dev/null)" ] && exit 0
            docker compose up -d && echo "$new" > .deployed && docker image prune -f
            SH
            echo '*/5 * * * * root flock -n /tmp/cloudops.lock bash /opt/cloudops/update.sh' > /etc/cron.d/cloudops
  WorkerGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    Properties:
      MinSize: '1'
      MaxSize: '1'
      VPCZoneIdentifier: [!Ref PublicA, !Ref PublicB]
      LaunchTemplate: { LaunchTemplateId: !Ref WorkerTemplate, Version: !GetAtt WorkerTemplate.LatestVersionNumber }
  AppGroup:
    Type: AWS::AutoScaling::AutoScalingGroup
    DependsOn: [WorkerGroup, WebListener, ApiListener]
    Properties:
      MinSize: '2'
      DesiredCapacity: '2'
      MaxSize: '3'
      VPCZoneIdentifier: [!Ref PublicA, !Ref PublicB]
      LaunchTemplate: { LaunchTemplateId: !Ref AppTemplate, Version: !GetAtt AppTemplate.LatestVersionNumber }
      TargetGroupARNs: [!Ref WebTargets, !Ref ApiTargets]
      HealthCheckType: ELB
      HealthCheckGracePeriod: 420
  CpuScaling:
    Type: AWS::AutoScaling::ScalingPolicy
    Properties:
      AutoScalingGroupName: !Ref AppGroup
      PolicyType: TargetTrackingScaling
      TargetTrackingConfiguration:
        PredefinedMetricSpecification: { PredefinedMetricType: ASGAverageCPUUtilization }
        TargetValue: 60

Outputs:
  Url:
    Value: !Sub 'http://${Alb.DNSName}'
TEMPLATE

aws cloudformation deploy --stack-name cloudops --template-file cloudops.yml \
  --parameter-overrides VpcId=$VPC PublicA=$(subnet us-east-1a) PublicB=$(subnet us-east-1b) MultiAz=${MULTI_AZ:-true}

aws cloudformation describe-stacks --stack-name cloudops --query 'Stacks[0].Outputs[0].OutputValue' --output text