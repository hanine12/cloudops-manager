import { Injectable } from '@nestjs/common';
import { CreateMonitoringDto } from './dto/create-monitoring.dto.js';
import { UpdateMonitoringDto } from './dto/update-monitoring.dto.js';

@Injectable()
export class MonitoringService {
  create(_createMonitoringDto: CreateMonitoringDto) {
    return 'This action adds a new monitoring';
  }

  findAll() {
    return `This action returns all monitoring`;
  }

  findOne(id: number) {
    return `This action returns a #${id} monitoring`;
  }

  update(id: number, _updateMonitoringDto: UpdateMonitoringDto) {
    return `This action updates a #${id} monitoring`;
  }

  remove(id: number) {
    return `This action removes a #${id} monitoring`;
  }
}
