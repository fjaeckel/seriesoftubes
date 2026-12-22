// The carriers that sell transit in the regional capitals of 48-cities-asia.js (W3): each country's priced incumbent,
// or where its home networks sell no transit, Drizzle Electric, which sells to anyone anywhere. One carrier per line.
for(const [n,cs] of Object.entries({
 atl:['amd','ccu','gau','lko'],
 cht:['tao','tnn'],
 ctc:['can','cgo','cgq','ckg','csx','ctu','foc','hak','het','hfe','hgh','hrb','inc','jin','khn','kmg','kwe','lhw','nkg','nng','she','sjw','tsn','tyn','urc','wuh','xiy','xnn'],
 drz:['bdj','bdo','bth','djb','dps','jog','mea','pdg','pku','plm','ptk','sem','sng','sub','tkg','upg'],
 kdi:['cts','kij','ngo','oka','sdi'],
 kzt:['alm'],
 mpt:['mal','rgn'],
 ptc:['lhe'],
 tmy:['kch','pen'],
 vtl:['dad'],
}))NETS.find(x=>x.id===n).pops.push(...cs);
