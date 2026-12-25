# Falco Computing Cluster

Falco is the high-performance computing cluster of the University of Montelume. It is managed by the Scientific Computing Unit (SCU) and is available to researchers, doctoral students and students working on a dissertation.

## Getting an account

Accounts are requested through the portal. Students need a sponsor, that is a member of staff who takes responsibility for the project. The SCU opens the account within three working days. It stays active for one year and is renewed by the sponsor with a single click.

Access is by SSH with a key; passwords are not accepted. From outside the campus network, connect to the VPN first. After five failed attempts the address is blocked for one hour.

## Partitions

Programs are not started directly on the login node. They are described in a script and sent to a queue, called a partition. Each has its own limits.

| Partition | Nodes | Longest run | Memory per node | Intended use |
| --- | --- | --- | --- | --- |
| short | 12 | 2 hours | 128 GB | Tests and debugging |
| standard | 48 | 48 hours | 256 GB | Ordinary jobs |
| bigmem | 4 | 72 hours | 2 TB | Assembly of large data sets |
| gpu | 8 | 24 hours | 512 GB | Training of neural networks |

A user may have up to 30 jobs running at the same time. Others wait in the queue, where priority depends on how much the group has used the cluster in the last two weeks.

## A first job

The following script asks for one graphics card and eight processor cores for six hours.

```bash
#!/bin/bash
#SBATCH --partition=gpu
#SBATCH --gres=gpu:1
#SBATCH --cpus-per-task=8
#SBATCH --time=06:00:00
module load python/3.12
srun python train.py
```

Save it as `train.sh` and send it with `sbatch train.sh`. The command `squeue --me` shows its state, and `scancel` followed by the job number stops it.

## Storage

There are three areas. The home directory has 50 GB per user and is copied to tape every night. The project area has 2 TB per group and is copied once a week. The scratch area has no fixed limit but no copies either, and files that have not been opened for 30 days are deleted automatically.

It is much faster than the other two, so programs should read and write there while they run. Move the results you want to keep as soon as the job ends.

## Software

Common compilers and libraries are available through modules. Run `module avail` to see the list. Users can install Python packages in their own environments, and containers in Apptainer format are supported. Licensed programs are installed on request if the department covers the cost.

## Maintenance and support

Falco is stopped for maintenance on the second Wednesday of each month, from 08:00 to 14:00. Jobs that would not finish in time stay in the queue and start afterwards. The SCU can be reached by opening a ticket, and holds an open clinic every Thursday at 15:00 in room T-305.

## Acknowledgement

Publications based on work done on Falco should mention the cluster and the project number. Every two years the SCU uses this information to justify the purchase of new hardware, so please do not forget it.
