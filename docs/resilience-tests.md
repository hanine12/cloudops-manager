# Resilience tests

| Test | Expected | Observed | Time to recover |
|---|---|---|---|
| Terminate one app server | App stays up, server replaced | | |
| Database failover | Short interruption, then recovery | | |
| CPU load | Third app server starts | | |
| Snapshot restore | Restored database becomes available | | Not applicable |