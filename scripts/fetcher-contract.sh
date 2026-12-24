#!/bin/sh
# Full contract test through the fetcher, using the exact body shapes client.ts sends.
set -e
F=http://localhost:18080
K="authorization: Bearer testsecret"
J="content-type: application/json"
NOW=$(date +%s%3N)

echo "== SEARCH (form body + stamp) =="
curl -s -X POST $F/fetch -H "$K" -H "$J" -d "{\"url\":\"https://online.hrtchp.com/oprs-web/forward/booking/avail/services.do\",\"method\":\"POST\",\"body\":\"txtJourneyDate=25%2F12%2F2026&startPlaceId=1497338854193&endPlaceId=1497516974425&ajaxAction=fw&singleLady=&qryType=0&parameter1=$NOW&parameter2=&actionType=bookTickets&X=$NOW\"}" > /tmp/s.json
node -e "
const r = require('/tmp/s.json');
const b = r.body || '';
console.log('status', r.status, 'ctx', r.ctx, 'len', b.length, 'rows', (b.match(/rSetForward/g) || []).length, 'srvceNO', (b.match(/srvceNO/g) || []).length);
console.log(b.includes('errormsg') ? 'ERROR BOX: ' + b.slice(b.indexOf('errormsg'), b.indexOf('errormsg') + 160).replace(/\n/g, ' ') : 'no error box');
"

echo
echo "== BOARDING (form body + stamp) =="
curl -s -X POST $F/fetch -H "$K" -H "$J" -d "{\"url\":\"https://online.hrtchp.com/oprs-web/ajax/forward/layout/boardPoints.do\",\"method\":\"POST\",\"body\":\"ajaxAction=fw&txtJourneyDate=25%2F12%2F2026&serviceId=1735285270360&startPlaceId=1497338854193&routeCode=1760625918471&endPlaceId=1497516974425&serviceCategoryId=1745050407529&rtDepartuteTime=08%3A00&fwArrivalTime=16%3A30&arrivalDay=0&parameter1=$NOW&parameter2=&actionType=bookTickets&X=$NOW\"}" > /tmp/b.json
node -e "
const r = require('/tmp/b.json');
const b = r.body || '';
console.log('status', r.status, 'ctx', r.ctx, 'len', b.length, 'boardSelect', b.includes('onwardBoardId'), 'concession', b.includes('concessionId'));
require('fs').writeFileSync('/tmp/ctx.txt', r.ctx || '');
"

echo
echo "== SEAT MAP (same ctx, form body + stamp) =="
CTX=$(cat /tmp/ctx.txt)
curl -s -X POST $F/fetch -H "$K" -H "$J" -d "{\"url\":\"https://online.hrtchp.com/oprs-web/ajax/forward/layout/view.do\",\"method\":\"POST\",\"body\":\"ajaxAction=fw&endPlaceId=1497516974425&startPlaceId=1497338854193&onwardBoardId=1497338854193&onwardDroppingId=1497516974425&searchType=0&serviceCategoryId=1745050407529&serviceId=1735285270360&txtJourneyDate=25%2F12%2F2026&txtReturnJourneyDate=&srvcTypeCatgId=&singleLady=&concessionId=1497426580337&parameter1=$NOW&parameter2=&actionType=bookTickets&X=$NOW\",\"ctx\":\"$CTX\"}" > /tmp/v.json
node -e "
const r = require('/tmp/v.json');
const b = r.body || '';
console.log('status', r.status, 'ctx', r.ctx, 'len', b.length, 'seatCells', (b.match(/seatclass|blockedclass|snoClass|ladiesclass/gi) || []).length, 'maxPax', b.includes('maxPassengerAllowed'));
console.log(b.slice(0, 160).replace(/\n/g, ' '));
"
