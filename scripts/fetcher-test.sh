#!/bin/sh
# Exercises the fetcher exactly the way the app will: health, auth, allowlist,
# a home page read, a destinations read and a search. Run inside WSL.
set -e
F=http://localhost:18080
K="authorization: Bearer testsecret"
J="content-type: application/json"

echo "HEALTH:" && curl -s $F/healthz && echo

echo "AUTH (expect 401):" && curl -s -o /dev/null -w '%{http_code}\n' -X POST $F/fetch -H "$J" -d '{}'

echo "ALLOWLIST (expect 400):" && curl -s -o /dev/null -w '%{http_code}\n' -X POST $F/fetch -H "$K" -H "$J" \
  -d '{"url":"https://online.hrtchp.com/oprs-web/booking/paxInfo.do","method":"POST"}'

echo "HOME (expect 200 + jsondata):" && curl -s -X POST $F/fetch -H "$K" -H "$J" \
  -d '{"url":"https://online.hrtchp.com/oprs-web/guest/home.do?h=1","method":"GET"}' \
  | head -c 300 && echo

echo "DESTINATIONS (expect JSON array):" && curl -s -X POST $F/fetch -H "$K" -H "$J" \
  -d '{"url":"https://online.hrtchp.com/oprs-web/ajax/endPlaces/load.do?startPlaceId=1497366981738","method":"GET"}' \
  | head -c 200 && echo

echo "SEARCH (expect ForwardResults + rows):" && curl -s -X POST $F/fetch -H "$K" -H "$J" \
  -d '{"url":"https://online.hrtchp.com/oprs-web/forward/booking/avail/services.do?txtJourneyDate=25%2F12%2F2026&startPlaceId=1497366981738&endPlaceId=1497516974425&ajaxAction=fw&singleLady=&qryType=0","method":"POST"}' \
  > /tmp/search.json
node -e "const r=require('/tmp/search.json');console.log('status',r.status,'ctx',r.ctx,'grid',r.body.includes('ForwardResults'),'rows',(r.body.match(/rSetForward/g)||[]).length,'services:',(r.body.match(/Services:\\s*(\\d+)/)||[])[1])"
