#!/bin/sh
# Full-stack check against the running compose stack (app + fetcher + redis).
A=http://localhost:3100

echo "== /api/health =="
curl -s "$A/api/health" && echo

echo
echo "== /api/services (app -> fetcher -> HRTC -> app parser) =="
curl -s "$A/api/services?from=1497338854193&to=1497516974425&date=2026-12-25" > /tmp/stack-s.json
node -e "
const r = require('/tmp/stack-s.json');
if (r.error) { console.log('ERROR', JSON.stringify(r.error).slice(0, 160)); process.exit(1); }
console.log('services', r.services.length, '| first:', JSON.stringify({ number: r.services[0].number, type: r.services[0].busType, dep: r.services[0].departure, arr: r.services[0].arrival, fare: r.services[0].fare, seats: r.services[0].seats }));
"

echo
echo "== /api/seats (boarding + live seat map) =="
curl -s "$A/api/seats?from=1497338854193&to=1497516974425&date=2026-12-25&serviceId=1735285270360&routeId=1760625918471&categoryId=1745050407529&departure=08:00&arrival=16:30&arrivalDay=0" > /tmp/stack-v.json
node -e "
const r = require('/tmp/stack-v.json');
if (r.error) { console.log('ERROR', JSON.stringify(r.error).slice(0, 160)); process.exit(1); }
const seats = r.layout.seats || [];
console.log('boarding', r.boarding.length, '| dropping', r.dropping.length, '| concessions', r.concessions.length, '| seat count', seats.length, '| grid', r.layout.rows + 'x' + r.layout.columns, '| max pax', r.layout.maxPassengers, '| supported', r.layout.supported);
console.log('sample seat', JSON.stringify(seats.find((s) => s.status === 'available') ?? null));
"

echo
echo "== /api/places + destinations =="
curl -s "$A/api/places/1497338854193/destinations" > /tmp/stack-d.json
node -e "
const r = require('/tmp/stack-d.json');
if (r.error) { console.log('ERROR', JSON.stringify(r.error).slice(0, 120)); process.exit(1); }
console.log('destinations', r.length, '| first', JSON.stringify(r[0]));
"
