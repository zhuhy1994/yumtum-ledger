#!/bin/zsh
# YumTum on iPhone: builds the app as it is, installs it on one simulator, and runs the tests once (or RUNS=3 times).
#
#   ./run.sh                          everything, once
#   RUNS=3 ./run.sh                   everything, three times
#   ./run.sh D_KeepingTests           one group
#   ./run.sh D_KeepingTests/testD2_offlineSaveSurvivesClosing
#
# SIM=<name or id of a simulator>     default: the one that's already on
# APP_PROJECT=<path to App.xcodeproj> default: ../app/native/ios/App/App.xcodeproj
# WORK=<folder for build and results> default: ../build
set -u
here=${0:A:h}
APP_PROJECT=${APP_PROJECT:-$here/../app/native/ios/App/App.xcodeproj}
WORK=${WORK:-$here/../build}; mkdir -p $WORK; WORK=${WORK:A}
BUNDLE=app.web.yumtumledger

sim=${SIM:-booted}
id=$(xcrun simctl list devices booted | grep -F "${${sim:#booted}:-(}" | grep -oE '[0-9A-F]{8}-([0-9A-F]{4}-){3}[0-9A-F]{12}' | head -1)
[[ -n $id ]] || { echo "No simulator is on (or not the one asked for). Start one: xcrun simctl boot 'iPhone 18 Pro Max'"; exit 2; }
where="platform=iOS Simulator,id=$id"

# whatever happens (also Ctrl-C): the app closed, light or dark as it was
look=$(xcrun simctl ui $id appearance)
putBack() {
  xcrun simctl terminate $id $BUNDLE 2>/dev/null
  xcrun simctl ui $id appearance $look
}
trap putBack EXIT; trap 'exit 130' INT TERM

common=(-destination $where -derivedDataPath $WORK/DerivedData)
building=(-quiet -jobs 2 COMPILER_INDEX_STORE_ENABLE=NO)
echo "Building the app…"
xcodebuild build -project $APP_PROJECT -scheme App -configuration Debug $common $building CODE_SIGNING_ALLOWED=NO > $WORK/build-app.log 2>&1 || { tail -20 $WORK/build-app.log; exit 1; }
echo "Building the tests…"
xcodebuild build-for-testing -project $here/YumTumExpert.xcodeproj -scheme YumTumExpert $common $building > $WORK/build-tests.log 2>&1 || { grep error: $WORK/build-tests.log | sort -u; exit 1; }
xcrun simctl install $id $WORK/DerivedData/Build/Products/Debug-iphonesimulator/App.app || exit 1

only=(); for t in $@; do only+=(-only-testing:YumTumUITests/$t); done
bad=0
for n in {1..${RUNS:-1}}; do
  rm -rf $WORK/run-$n.xcresult
  echo "Run $n"
  xcodebuild test-without-building -project $here/YumTumExpert.xcodeproj -scheme YumTumExpert $common -parallel-testing-enabled NO $only \
    -resultBundlePath $WORK/run-$n.xcresult > $WORK/run-$n.log 2>&1 || bad=1
  sed -nE "s/^Test Case '-\[YumTumUITests\.([A-Za-z_]+) ([A-Za-z0-9_]+)\]' (passed|failed|skipped) \(([0-9.]+) seconds\).*/  \3  \1\/\2  \4 s/p" $WORK/run-$n.log
  grep -E 'error: -\[' $WORK/run-$n.log | sed -E 's/^.*error: -\[YumTumUITests\.[A-Za-z_]+ /    ✗ /' | cut -c1-600
done
echo "Results, with a picture of each failure: $WORK/run-*.xcresult"
exit $bad
