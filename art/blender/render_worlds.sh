#!/bin/sh
# the four world pictures, one after another
cd "$(dirname "$0")"
for a in "day wide" "night wide" "day phone" "night phone"; do
  nice -n 10 v/bin/python world.py $a 2>&1 | grep -E "world-|Error|Trace|line "
done
