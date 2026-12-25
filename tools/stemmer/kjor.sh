# del k av 2. Fortsetter der den slapp, også hvis den ble stoppet av minnemangel.
set -o pipefail
for i in $(seq 40); do M=sk nice -n 5 cb/bin/python lag.py $1/2 2>feil$1.log | tee -a prat$1.log && break; sleep 20; done
