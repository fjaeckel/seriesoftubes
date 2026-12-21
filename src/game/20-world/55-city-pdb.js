/* Real-world calibration, pulled 2026-10-25 (Pacific islands 2026-10-26). Per city: [carrier-neutral facilities, network presences across them,
   ASNs registered in its country]. Facilities and presences are PeeringDB facilities within 50 km or in the same city
   (peeringdb.com/api/fac, net_count summed); ASNs per country are from bgp.he.net/report/world.
   Cities PeeringDB barely knows (added 2026-10-28) are marked: est. is an estimate from what is known to be there, with
   the country's ASN count. A city missing here keeps the plain regional price. One entry per line, sorted by id. */
const CITY_PDB={
 aac:[0,0,97], // est.
 aae:[1,3,16], // est.
 aal:[1,5,529], // est.
 aar:[0,0,1209], // est.
 aas:[0,0,2], // est.
 aaz:[0,0,103], // est.
 aba:[1,5,6683], // est.
 abg:[0,0,32], // est.
 abi:[1,3,33300], // est.
 abj:[5,11,32],
 abk:[0,0,304], // est.
 abm:[0,0,20], // est.
 abn:[0,0,7], // est.
 abq:[7,46,33300], // est.
 abv:[3,20,274],
 aby:[0,0,267], // est.
 acc:[7,78,124],
 add:[2,3,10],
 adf:[0,0,1209], // est.
 adl:[6,70,3196], // est.
 adm:[1,3,10], // est.
 ado:[0,0,304], // est.
 adz:[0,0,598], // est.
 aeh:[0,0,18], // est.
 aeo:[0,0,10], // est.
 aey:[1,2,93], // est.
 aga:[1,3,39], // est.
 ags:[2,0,814],
 agt:[1,4,124], // est.
 agu:[0,0,103], // est.
 ahu:[0,0,56], // est.
 aid:[0,0,16], // est.
 aiu:[1,3,1424], // est.
 aja:[0,0,2249], // est.
 ajd:[0,0,34], // est.
 aju:[4,3,9693],
 ajy:[0,0,10], // est.
 akf:[0,0,34], // est.
 akj:[0,0,10], // est.
 akl:[27,398,755],
 akn:[5,18,33300], // est.
 akr:[1,3,304], // est.
 aku:[1,3,304], // est.
 ala:[1,2,3], // est.
 alb:[3,12,33300], // est.
 ald:[0,0,20], // est.
 alg:[0,0,16],
 alj:[0,0,128], // est.
 alr:[1,2,1424], // est.
 als:[0,0,5], // est.
 alx:[2,8,97], // est.
 aly:[1,2,190], // est.
 ama:[1,10,33300], // est.
 amj:[0,0,18], // est.
 amm:[2,5,58],
 ams:[69,2731,1827],
 amt:[0,0,18], // est.
 anc:[3,12,33300], // est.
 anf:[0,0,450], // est.
 anp:[0,0,33300], // est.
 anr:[6,41,443],
 anu:[1,1,20],
 aoi:[2,4,1534],
 aot:[0,0,1534], // est.
 aph:[0,0,20], // est.
 apl:[1,3,36], // est.
 apw:[0,0,11],
 apz:[2,11,1209],
 aqi:[0,0,1534], // est.
 aqp:[1,4,267], // est.
 are:[0,0,124], // est.
 arg:[0,0,8], // est.
 arh:[1,8,6683], // est.
 ari:[0,0,450], // est.
 arj:[0,0,5], // est.
 ark:[2,8,124], // est.
 arn:[2,23,1827],
 arw:[1,6,1424], // est.
 asa:[0,0,304], // est.
 asb:[1,2,9], // est.
 asf:[1,12,6683], // est.
 ash:[86,1010,33300],
 ask:[0,0,142], // est.
 asm:[0,0,1], // est.
 asn:[0,0,1827], // est.
 aso:[0,0,10], // est.
 asp:[0,0,3196], // est.: no carrier-neutral facility, the incumbent's exchange
 ass:[0,0,1], // est.
 asu:[3,8,124],
 asw:[0,0,97], // est.
 ata:[0,0,11], // est.
 atf:[0,0,287], // est.
 ath:[6,108,307],
 ati:[0,0,53], // est.
 atm:[0,0,16], // est.
 atn:[42,589,33300],
 atr:[0,0,10], // est.
 atz:[1,3,97], // est.
 aub:[1,12,33300],
 auc:[0,0,598], // est.
 aug:[0,0,33300], // est.
 auh:[4,1,231],
 aus:[9,55,33300], // est.
 avl:[4,11,33300],
 avr:[0,0,187], // est.
 awa:[0,0,10], // est.
 awk:[0,0,304], // est.
 awl:[0,0,23], // est.
 axm:[0,0,598], // est.
 ayp:[0,0,267], // est.
 aza:[0,0,18], // est.
 azo:[0,0,287], // est.
 azr:[0,0,16], // est.
 azz:[0,0,34], // est.
 baa:[0,0,2], // est.
 bab:[0,0,16], // est.
 bae:[0,0,1], // est.
 bah:[8,8,28],
 bak:[0,0,34], // est.
 bao:[0,0,34], // est.
 baq:[2,8,598], // est.
 bar:[0,0,124], // est.
 bas:[0,3,9], // est.
 bau:[0,0,304], // est.
 bax:[2,16,6683], // est.
 bba:[0,0,16], // est.
 bbh:[0,0,287], // est.
 bbj:[1,2,6683], // est.
 bbk:[0,0,39], // est.
 bbt:[0,0,124], // est.
 bbx:[1,3,199], // est.
 bbz:[0,0,9], // est.
 bck:[1,2,46], // est.
 bcm:[1,6,1424], // est.
 bcn:[13,159,1341],
 bct:[7,38,33300], // est.
 bcv:[0,1,38], // est.
 bda:[2,8,25], // est.
 bde:[0,0,4027],
 bdi:[0,0,18], // est.
 bdk:[0,0,32], // est.
 bdm:[2,4,33300], // est.
 bdn:[3,17,33300],
 bdr:[0,0,37], // est.
 bdt:[0,0,57], // est.
 bea:[0,0,34], // est.
 bec:[0,0,16], // est.
 bef:[0,0,35], // est.
 beg:[7,49,227],
 bei:[0,0,97], // est.
 bej:[0,0,30], // est.
 bel:[3,7,9693],
 bem:[0,0,39], // est.
 ben:[1,3,34], // est.
 bep:[1,2,124], // est.
 ber:[22,351,3705],
 bet:[16,174,152],
 bew:[1,3,36], // est.
 bey:[2,1,191],
 bfn:[2,8,879], // est.
 bfs:[0,0,4027], // est.
 bft:[1,2,1424], // est.
 bga:[0,0,598], // est.
 bgc:[0,0,187], // est.
 bgf:[0,0,5], // est.
 bgi:[1,5,20], // est.
 bgm:[0,0,274], // est.
 bgt:[0,0,124], // est.
 bgu:[0,0,5], // est.
 bgw:[3,2,222],
 bgx:[3,25,448], // est.
 bgz:[2,2,860],
 bhe:[0,0,755], // est.
 bhi:[0,0,879], // est.
 bhz:[13,40,9693],
 bia:[1,3,16], // est.
 bib:[0,0,24], // est.
 bii:[0,0,304], // est.
 bil:[0,0,18], // est.
 bio:[1,8,1341], // pulled 2026-11-01: PeeringDB lists Telxius Derio DC alone (8 networks); ASNs are Spain's
 bis:[0,0,33300], // est.
 biz:[0,0,30], // est.
 bja:[0,0,187], // est.
 bji:[1,3,16], // est.
 bjl:[1,1,12],
 bjm:[2,8,9], // est.
 bjr:[1,3,10], // est.
 bjv:[1,2,147], // est.
 bkc:[1,2,369], // est.
 bke:[0,0,20], // est.
 bkk:[32,397,675],
 bkm:[0,0,12], // est.
 bko:[2,2,11],
 bky:[1,3,57], // est.
 bkz:[0,0,124], // est.
 bla:[1,4,296], // est.
 blc:[1,8,2342], // est.
 bld:[1,3,16], // est.
 blg:[1,3,889], // est.
 blj:[1,3,16], // est.
 bll:[4,19,33300], // est.
 bln:[2,8,36], // est.
 blq:[2,16,1534],
 blr:[14,104,6412],
 blw:[0,0,24], // est.
 blz:[0,0,1209], // est.
 bmb:[0,0,5], // est.
 bmd:[0,0,16], // est.
 bmr:[1,5,1424], // est.
 bmt:[0,0,274], // est.
 bmw:[0,0,16], // est.
 bna:[7,35,33300], // est.
 bnb:[0,0,57], // est.
 bnd:[0,1,950], // est.
 bne:[21,277,3196],
 bnf:[0,0,33], // est.
 bng:[0,0,10], // est.
 bnh:[1,3,97], // est.
 bni:[1,3,304], // est.
 bno:[0,0,18], // est.
 bns:[0,0,296], // est.
 bnt:[0,0,23], // est.
 bnx:[1,8,46], // est.
 bnz:[0,0,46], // est.
 boa:[0,0,35], // est.
 boc:[0,0,158], // est.
 bod:[1,29,2249],
 bog:[16,195,598],
 boi:[3,12,33300], // est.
 boj:[1,9,889], // est.
 bom:[59,1050,6412],
 bon:[0,0,5], // est.
 boo:[1,2,448], // est.
 bor:[1,2,227], // est.
 bos:[31,209,33300],
 bou:[0,0,5], // est.
 boy:[2,8,33], // est.
 bpc:[0,0,34], // est.
 bpl:[0,0,18], // est.
 bqs:[1,6,6683], // est.
 bqt:[1,14,107], // est.
 bra:[0,0,24], // est.
 brb:[0,0,5], // est.
 bre:[14,27,3705],
 brg:[0,0,187], // est.
 bri:[2,31,1534],
 brj:[1,10,6683], // est.
 brk:[0,0,7], // est.
 brl:[1,7,1424], // est.
 brm:[0,0,296], // est.
 brn:[7,29,1209],
 brq:[2,15,775], // est.
 brr:[0,0,9], // est.
 bru:[33,328,443],
 brv:[0,0,18], // est.
 brw:[0,0,33300], // est.
 brx:[1,2,93], // est.
 brz:[0,0,5], // est.
 bsa:[0,0,24], // est.
 bsb:[14,108,9693],
 bsg:[0,0,7], // est.
 bsi:[0,0,274], // est.
 bsl:[4,32,1209],
 bsn:[1,4,1424], // est.
 bss:[0,0,12], // est.
 bsv:[1,10,1424], // est.
 bsw:[1,6,107], // est.
 bta:[0,0,34], // est.
 btg:[1,2,889], // est.
 btr:[2,6,33300], // est.
 bts:[4,97,199],
 btv:[5,11,33300],
 bua:[0,0,46], // est.
 bub:[0,0,2], // est.
 bud:[6,146,369],
 bue:[28,372,1357],
 buf:[10,36,33300], // est.
 bug:[1,3,79], // est.
 buh:[23,289,1424],
 bui:[0,0,16], // est.
 bul:[0,0,24], // est.
 buq:[2,8,37], // est.
 bur:[0,0,24], // est.
 buu:[0,0,11], // est.
 bux:[0,0,57], // est.
 bvb:[3,6,9693],
 bwe:[0,0,24], // est.
 bwi:[11,35,33300], // est.
 bwn:[3,2,11],
 byk:[1,3,32], // est.
 bys:[1,12,2743], // est.
 bza:[0,0,57], // est.
 bzb:[0,0,18], // est.
 bzc:[0,0,23], // est.
 bze:[0,0,38], // est.
 bzg:[1,14,2743], // est.
 bzm:[0,0,5], // est.
 bzt:[1,3,1424], // est.
 bzu:[1,4,1424], // est.
 bzv:[1,4,9], // est.
 caa:[0,0,124], // est.
 cab:[0,0,79], // est.
 cac:[4,6,9693],
 cae:[2,5,33300], // est.
 cag:[0,0,1534], // est.
 cai:[5,28,97],
 cak:[1,2,147], // est.
 cal:[15,127,2595],
 cap:[0,0,124], // est.
 cas:[2,2,39],
 cau:[2,2,9693],
 cbb:[0,0,71], // est.
 cbd:[1,4,775], // est.
 cbf:[2,5,33300], // est.
 cbl:[0,0,296], // est.
 cbo:[1,0,33],
 cbp:[0,0,187], // est.
 cbq:[1,3,304], // est.
 cbr:[5,60,3196], // est.
 cbv:[0,0,103], // est.
 cbx:[0,0,1534], // est.
 cce:[0,0,2], // est.
 ccp:[1,4,450], // est.
 ccs:[6,32,296],
 ccv:[1,3,227], // est.
 cdp:[0,0,267], // est.
 ceb:[4,25,750], // est.
 cej:[1,12,2342], // est.
 cek:[2,30,6683], // est.
 ces:[0,0,18], // est.
 cfk:[1,3,16], // est.
 cfu:[1,2,307], // est.
 cgb:[4,5,9693],
 cgr:[4,4,9693],
 cha:[0,0,274], // est.
 chc:[4,30,755], // est.
 chh:[0,0,267], // est.
 chi:[64,809,33300],
 chl:[0,0,814], // est.
 chm:[0,0,103], // est.
 chn:[0,0,35], // est.
 chr:[0,0,1209], // est.
 cht:[0,0,56], // est.
 chy:[0,0,37], // est.
 cib:[0,0,9], // est.
 cid:[5,9,33300],
 cij:[0,0,71], // est.
 cio:[0,0,124], // est.
 cip:[0,0,24], // est.
 cix:[1,4,267], // est.
 cja:[0,0,267], // est.
 cjt:[0,0,56], // est.
 ckc:[1,11,2342], // est.
 ckk:[1,3,6683], // est.
 cky:[1,5,20],
 clj:[1,13,1424], // est.
 cll:[0,0,267], // est.
 clo:[1,4,598], // est.
 clq:[0,0,814], // est.
 cls:[1,2,1424], // est.
 clt:[0,0,126], // est.
 cmb:[0,0,187], // est.
 cmh:[9,50,33300], // est.
 cmu:[0,0,46], // est.
 cmy:[0,0,126], // est.
 cnd:[1,11,1424], // est.
 cnk:[0,0,9], // est.
 cnl:[0,0,53], // est.
 cnq:[0,0,1357], // est.
 coa:[0,0,24], // est.
 con:[0,0,33300], // est.
 coo:[2,8,20], // est.
 cor:[2,29,1357],
 cov:[0,0,124], // est.
 cpe:[0,0,814], // est.
 cph:[30,290,529],
 cpo:[0,0,450], // est.
 cpq:[19,65,9693],
 cpt:[6,267,879],
 cpv:[4,12,9693],
 cqm:[0,0,103], // est.
 cra:[1,11,1424], // est.
 crl:[19,60,33300], // est.
 crt:[0,0,128], // est.
 crw:[1,3,33300], // est.
 csl:[0,0,24], // est.
 csn:[0,0,33300], // est.
 csy:[1,13,6683], // est.
 ctc:[0,0,1357], // est.
 ctd:[0,0,158], // est.
 ctg:[3,10,598], // est.
 ctm:[0,0,814], // est.
 cuc:[1,4,598], // est.
 cue:[0,0,287], // est.
 cuj:[0,0,103], // est.
 cul:[1,2,814], // est.
 cum:[0,0,296], // est.
 cur:[3,20,25], // est.
 cuu:[1,2,814], // est.
 cuz:[1,4,267], // est.
 cvg:[14,41,33300], // est.
 cvj:[1,2,814], // est.
 cvm:[0,0,814], // est.
 cwb:[11,79,9693],
 cwc:[1,11,2342], // est.
 cwl:[3,5,4027],
 cxj:[2,3,9693],
 cxt:[0,0,79], // est.
 cyr:[0,0,53], // est.
 cys:[1,2,33300], // est.
 cze:[0,0,296], // est.
 czh:[0,0,38], // est.
 czl:[2,8,16], // est.
 czo:[0,0,1534], // est.
 czp:[0,0,124], // est.
 dab:[0,0,124], // est.
 dac:[30,107,2105],
 dal:[59,969,33300],
 dam:[0,0,15], // est.
 dar:[9,67,124],
 dau:[0,0,46], // est.
 dav:[0,0,158], // est.
 dba:[0,0,18], // est.
 dbc:[1,4,889], // est.
 dbl:[0,0,23], // est.
 dbo:[0,0,32], // est.
 dbv:[1,2,147], // est.
 ddg:[0,0,33], // est.
 deb:[1,8,369], // est.
 del:[31,479,6412],
 den:[28,310,33300],
 dga:[0,0,38], // est.
 dgo:[0,0,814], // est.
 dhu:[0,0,24], // est.
 die:[0,0,25], // est.
 dif:[0,0,10], // est.
 dij:[1,10,2249],
 dik:[0,0,5], // est.
 dil:[1,0,21], // est.
 dim:[0,0,32], // est.
 dir:[1,3,10], // est.
 dis:[0,0,9], // est.
 djg:[0,0,16], // est.
 djl:[0,0,16], // est.
 djm:[0,0,9], // est.
 djo:[0,0,20], // est.
 dka:[0,0,304], // est.
 dkr:[2,4,23],
 dks:[0,0,6683], // est.
 dla:[3,14,34],
 dlh:[3,11,33300],
 dlm:[0,0,1209], // est.
 dlo:[0,0,32], // est.
 dmg:[0,0,124], // est.
 dmh:[0,0,97], // est.
 dmt:[0,0,304], // est.
 dmy:[0,0,97], // est.
 dmz:[0,0,13], // est.
 dni:[0,0,13], // est.
 dnk:[2,34,2342], // est.
 dod:[1,4,90],
 dog:[0,0,13], // est.
 doh:[6,29,31],
 dom:[0,2,8], // est.
 dor:[0,0,33], // est.
 dov:[0,0,33300], // est.
 dpg:[0,0,11], // est.
 drm:[1,4,448], // est.
 drn:[0,0,34], // est.
 drs:[8,28,3705],
 drw:[3,15,3196],
 dsm:[3,10,33300], // est.
 dss:[0,0,10], // est.
 dsz:[0,0,20], // est.
 dtr:[1,4,1424], // est.
 dts:[0,0,304], // est.
 dtw:[16,136,33300], // est.
 dua:[1,5,124], // est.
 dub:[21,277,350],
 dud:[1,4,755], // est.
 due:[0,0,79], // est.
 dur:[4,137,879],
 dus:[13,350,3705], // 14 listed, one closed; Digital Realty DUS1-3 alone has 141 networks
 dut:[0,0,33300], // est.
 dva:[1,2,1424], // est.
 dvn:[2,28,33300],
 dvo:[2,10,750], // est.
 dxb:[8,135,231],
 dyr:[0,0,6683], // est.
 dyu:[1,3,45],
 dzo:[0,0,53], // est.
 ebd:[0,0,13], // est.
 ebj:[1,5,529], // est.
 ebw:[0,0,34], // est.
 eby:[0,0,16], // est.
 edd:[0,0,13], // est.
 edi:[4,46,4027],
 edl:[1,3,274], // est.
 edm:[0,0,13], // est.
 eeh:[0,0,22], // est.
 egn:[0,0,13], // est.
 ego:[1,9,6683], // est.
 egr:[1,2,369], // est.
 egs:[1,2,93], // est.
 eis:[0,0,860], // est.
 elb:[1,3,124], // est.
 elf:[0,0,13], // est.
 elg:[0,0,16], // est.
 ell:[0,0,13], // est.
 elp:[1,28,33300], // est.
 elt:[0,0,97], // est.
 elu:[0,0,16], // est.
 emb:[0,0,274], // est.
 emg:[0,0,16], // est.
 emn:[0,0,10], // est.
 ems:[1,3,1827], // est.
 emy:[1,3,97], // est.
 enc:[0,0,124], // est.
 enu:[1,3,304], // est.
 era:[0,0,24], // est.
 erd:[1,3,369], // est.
 erf:[3,6,3705],
 erh:[0,0,39], // est.
 esb:[8,24,1295],
 esc:[0,0,103], // est.
 esl:[1,3,6683], // est.
 esm:[0,0,287], // est.
 est:[0,0,35], // est.
 etf:[0,0,16], // est.
 eug:[3,15,33300],
 evn:[7,6,161],
 evo:[0,0,187], // est.
 ewo:[0,0,9], // est.
 eyp:[0,0,598], // est.
 faa:[0,0,20], // est.
 fao:[0,0,187], // est.
 far:[4,21,33300], // est.
 fbg:[2,5,1209],
 fbm:[2,8,57], // est.
 fcs:[1,3,1424], // est.
 fda:[0,0,18], // est.
 fdf:[1,5,10], // est.
 fdo:[0,0,53], // est.
 fdu:[0,0,57], // est.
 fec:[5,4,9693],
 fez:[2,8,39], // est.
 fft:[0,0,33300], // est.
 fie:[1,2,124], // est.
 fih:[7,19,57],
 fki:[1,3,57], // est.
 fla:[0,0,598], // est.
 fld:[0,0,124], // est.
 fln:[5,23,9693],
 flr:[1,1,1534],
 flu:[1,2,1011], // est.
 fma:[0,0,1357], // est.
 fmi:[0,0,57], // est.
 fna:[2,10,22],
 fnc:[0,0,187], // est.
 fng:[0,0,33], // est.
 fnj:[0,0,1], // est.
 fol:[0,0,124], // est.
 for:[16,362,9693],
 fra:[56,2450,3705],
 frb:[0,0,53], // est.
 frf:[1,2,1209],
 frn:[0,0,39], // est.
 frs:[0,0,103], // est.
 fru:[2,3,78],
 fsd:[5,12,33300],
 fsh:[0,0,18], // est.
 ftk:[0,0,23], // est.
 ftx:[0,0,9], // est.
 fuj:[1,49,231],
 fuk:[5,50,1330], // QTnet QD3 has 14 networks, BBIX Fukuoka is there; the rest est.
 fun:[1,0,3], // est.
 fwl:[0,0,8], // est.
 fym:[1,3,97], // est.
 fyt:[0,0,18], // est.
 gae:[0,0,30], // est.
 gaf:[0,0,30], // est.
 gag:[0,0,32], // est.
 gaq:[0,0,11], // est.
 gas:[0,0,274], // est.
 gaw:[0,0,33], // est.
 gbe:[1,2,39],
 gbg:[0,0,18], // est.
 gbh:[0,0,24], // est.
 gbv:[1,2,889], // est.
 gch:[1,2,6683], // est.
 gda:[0,0,187], // est.
 gdl:[4,22,814],
 gdn:[2,18,2743], // est.
 gdx:[1,2,6683], // est.
 geg:[5,39,33300], // est.
 gei:[0,0,124], // est.
 geo:[0,2,8], // est.
 gfo:[0,0,8], // est.
 ggr:[0,0,24], // est.
 gha:[0,0,16], // est.
 ght:[0,0,34], // est.
 gid:[0,0,9], // est.
 gis:[0,0,755], // est.
 giu:[1,2,1424], // est.
 gjk:[1,2,124], // est.
 gjl:[0,0,16], // est.
 gka:[0,0,46], // est.
 glk:[0,0,24], // est.
 glr:[0,0,1209], // est.
 glz:[1,11,1424], // est.
 gma:[0,0,57], // est.
 gmb:[0,0,10], // est.
 gme:[2,19,107], // est.
 gmn:[0,0,755], // est.
 gmo:[0,0,304], // est.
 gna:[1,15,107], // est.
 gnd:[0,2,11], // est.
 gni:[0,0,35], // est.
 gnk:[1,2,6683], // est.
 gnr:[0,0,296], // est.
 gnz:[0,0,39], // est.
 goa:[5,6,1534],
 gob:[0,0,22], // est.
 goj:[2,31,6683], // est.
 gos:[1,2,147], // est.
 got:[8,45,1011], // est.
 gou:[0,0,34], // est.
 gpa:[1,9,307], // est.
 gra:[0,0,287], // est.
 grc:[0,0,126], // est.
 grq:[5,47,1827],
 grr:[3,28,33300], // est.
 grv:[1,8,6683], // est.
 gry:[0,0,34], // est.
 grz:[4,17,860],
 gso:[0,0,124], // est.
 gsp:[3,12,33300], // est.
 gst:[0,0,103], // est.
 gsu:[0,0,13], // est.
 gsv:[2,23,6683], // est.
 gto:[4,1,814], // León's facilities, half an hour away
 gua:[5,16,103],
 gue:[0,0,39], // est.
 guk:[0,0,16], // est.
 gum:[6,28,11],
 gur:[0,0,46], // est.
 gus:[0,0,304], // est.
 gva:[7,111,1209],
 gvl:[2,6,1011], // est.
 gwd:[0,0,37], // est.
 gwe:[0,0,37], // est.
 gwy:[0,0,350], // est.
 gxq:[0,0,450], // est.
 gya:[1,3,6717], // est.
 gyd:[7,15,131],
 gye:[1,4,287], // est.
 gyn:[5,28,9693],
 gza:[2,8,57], // est.
 gzb:[0,0,18], // est.
 gzo:[1,5,2743], // est.
 had:[1,3,1011], // est.
 hag:[6,127,1827],
 hah:[0,0,4], // est.
 haj:[9,14,3705],
 ham:[26,228,3705],
 han:[7,19,1029],
 har:[2,6,33300], // est.
 hav:[0,0,8], // est.: no neutral data center
 hba:[2,10,3196], // est.
 hch:[0,0,267], // est.
 hda:[0,0,9], // est.
 hdk:[1,4,775], // est.
 hel:[23,232,427],
 her:[1,8,307], // est.
 hfd:[3,12,33300], // est.
 hfx:[3,20,2595], // est.
 hga:[1,3,24], // est.
 hgo:[0,0,32], // est.
 hgu:[1,4,46], // est.
 hir:[1,0,11],
 hkg:[57,1107,1514],
 hkn:[0,0,46], // est.
 hkv:[1,3,889], // est.
 hln:[0,0,33300], // est.
 hlt:[0,0,11], // est.
 hlz:[1,4,755], // est.
 hmb:[0,0,274], // est.
 hmj:[1,12,2342], // est.
 hmn:[1,3,427], // est.
 hmo:[2,3,814],
 hmr:[1,2,448], // est.
 hmy:[1,3,427], // est.
 hnl:[7,33,33300],
 hns:[1,2,1011], // est.
 hol:[0,0,274], // est.
 hoo:[0,0,124], // est.
 hou:[21,173,33300],
 hpa:[0,2,1011], // est.
 hpr:[0,0,18], // est.
 hps:[1,2,256], // est.
 hrd:[0,0,128], // est.
 hre:[1,0,37],
 hrg:[0,0,97], // est.
 hrk:[3,47,2342], // est.
 hrl:[7,213,1827],
 hrr:[0,0,10], // est.
 hrs:[1,0,1209],
 hrt:[2,6,1827],
 hrz:[0,0,267], // est.
 hta:[1,9,6683], // est.
 hua:[1,3,79], // est.
 hue:[0,0,103], // est.
 huu:[1,4,267], // est.
 hvl:[0,0,267], // est.
 hyd:[17,152,6412],
 hyo:[1,4,267], // est.
 hza:[0,0,34], // est.
 iar:[1,14,6683], // est.
 ias:[1,12,1424], // est.
 iba:[0,0,287], // est.
 ibd:[2,8,304], // est.
 ibe:[0,0,598], // est.
 ica:[0,0,267], // est.
 icn:[37,201,1197],
 ifj:[1,2,93], // est.
 ifo:[1,10,2342], // est.
 igu:[5,26,124],
 igz:[0,0,16], // est.
 ijk:[2,16,6683], // est.
 ikt:[2,16,6683], // est.
 ilr:[1,3,304], // est.
 ilz:[1,3,199], // est.
 ina:[0,0,36], // est.
 ind:[8,45,33300], // est.
 ini:[1,8,227], // est.
 inn:[5,16,860],
 ino:[0,0,57], // est.
 inu:[1,0,5], // est.
 inz:[8,40,1330], // est.
 ioa:[1,5,307], // est.
 ion:[0,0,9], // est.
 iqq:[0,0,450], // est.
 iqt:[0,0,267], // est.
 iri:[0,0,124], // est.
 irj:[0,0,1357], // est.
 iro:[0,0,5], // est.
 irp:[0,0,57], // est.
 isb:[3,4,488],
 isk:[0,0,274], // est.
 ism:[0,0,97], // est.
 ist:[28,334,1290],
 isz:[0,0,16], // est.
 itn:[0,0,274], // est.
 ivc:[1,2,755], // est.
 iwa:[1,9,6683], // est.
 jal:[0,0,304], // est.
 jam:[0,0,2], // est.
 jan:[1,3,33300], // est.
 jax:[9,74,33300], // est.
 jed:[5,25,220],
 jef:[0,0,33300], // est.
 jer:[2,10,454], // est.
 jgd:[1,2,227], // est.
 jgp:[0,0,35], // est.
 jgv:[1,2,256], // est.
 jhb:[6,25,434], // est.
 jhl:[1,2,775], // est.
 jhv:[0,1,256], // est.
 jia:[0,0,71], // est.
 jib:[3,19,5],
 jij:[0,0,10], // est.
 jjb:[0,0,12], // est.
 jkg:[1,4,1011], // est.
 jkt:[98,3015,4108],
 jlp:[0,0,103], // est.
 jmb:[1,3,889], // est.
 jnb:[14,561,879],
 jnd:[0,0,30], // est.
 jng:[0,0,35], // est.
 jnt:[0,0,35], // est.
 jnu:[1,2,33300], // est.
 joe:[1,3,427], // est.
 jok:[1,7,6683], // est.
 jos:[1,3,304], // est.
 jow:[0,0,24], // est.
 jpa:[4,18,9693],
 jsy:[1,2,307], // est.
 jtp:[0,0,103], // est.
 jub:[1,0,23],
 juj:[1,4,1357], // est.
 jut:[0,0,126], // est.
 jwa:[0,0,39], // est.
 jyv:[1,6,427], // est.
 kaa:[0,0,24], // est.
 kab:[0,0,274], // est.
 kad:[2,8,304], // est.
 kae:[0,0,11], // est.
 kaf:[0,0,97], // est.
 kaj:[1,2,427], // est.
 kan:[2,8,304], // est.
 kao:[0,0,23], // est.
 kar:[1,2,307], // est.
 kay:[0,0,33], // est.
 kaz:[0,0,9], // est.
 kbh:[0,0,124], // est.
 kbl:[1,5,84], // est.
 kbo:[0,0,57], // est.
 kbs:[0,0,22], // est.
 kbw:[0,0,24], // est.
 kcx:[1,2,124], // est.
 kcy:[22,313,33300],
 kda:[0,0,23], // est.
 kdc:[0,0,20], // est.
 kdg:[0,0,33], // est.
 kdx:[0,0,13], // est.
 keb:[0,0,30], // est.
 kec:[1,5,369], // est.
 ked:[0,0,10], // est.
 kef:[1,2,93], // est.
 keg:[0,0,57], // est.
 kei:[0,0,274], // est.
 kej:[1,14,6683], // est.
 kel:[4,4,3705],
 ken:[0,0,22], // est.
 keu:[0,0,274], // est.
 kfa:[0,0,10], // est.
 kfd:[0,0,124], // est.
 kfr:[0,0,23], // est.
 kga:[1,3,57], // est.
 kgb:[0,0,5], // est.
 kgd:[1,12,6683], // est.
 kgg:[0,0,23], // est.
 kgi:[0,0,34], // est.
 kgj:[1,6,227], // est.
 kgk:[1,5,6683], // est.
 kgl:[5,14,34],
 kgo:[1,9,2342], // est.
 khc:[0,0,16], // est.
 khe:[1,12,2342], // est.
 khi:[7,15,488],
 khm:[0,0,34], // est.
 khv:[2,16,6683], // est.
 kia:[0,0,20], // est.
 kid:[0,0,11], // est.
 kii:[0,0,274], // est.
 kil:[0,0,274], // est.
 kim:[0,0,879], // est.
 kin:[2,10,30], // est.
 kis:[1,3,274], // est.
 kiu:[0,0,9], // est.
 kiv:[5,12,132],
 kja:[2,30,6683], // est.
 kjd:[0,0,274], // est.
 kji:[1,2,889], // est.
 kjk:[0,0,23], // est.
 kkd:[1,2,227], // est.
 kkm:[0,0,274], // est.
 kkp:[0,0,46], // est.
 kkr:[1,2,1011], // est.
 kks:[1,2,124], // est.
 kkt:[0,0,18], // est.
 kkw:[2,28,2743], // est.
 kla:[2,18,71],
 klc:[1,8,2743], // est.
 kld:[1,11,6683], // est.
 klf:[1,8,6683], // est.
 klj:[1,7,190], // est.
 klm:[0,0,12], // est.
 klr:[1,2,1011], // est.
 klu:[3,41,860],
 klv:[1,2,775], // est.
 kma:[0,0,46], // est.
 kmk:[1,6,2342], // est.
 kmn:[0,0,57], // est.
 kmo:[0,0,18], // est.
 kmp:[0,0,22], // est.
 kmr:[0,0,18], // est.
 kms:[2,8,124], // est.
 kmu:[0,0,24], // est.
 kmw:[1,7,6683], // est.
 kmy:[1,3,6683], // est.
 knd:[0,0,57], // est.
 knk:[0,0,9], // est.
 knn:[0,0,20], // est.
 kno:[1,3,775], // est.
 kny:[0,0,39], // est.
 kok:[1,2,427], // est.
 kom:[1,2,307], // est.
 kou:[0,0,11], // est.
 kpg:[0,0,274], // est.
 kpj:[1,2,147], // est.
 kps:[0,0,274], // est.
 kpv:[1,3,369], // est.
 kpz:[1,2,147], // est.
 kra:[0,0,11], // est.
 krd:[1,2,256], // est.
 krn:[0,0,1], // est.
 kro:[1,8,6683], // est.
 krr:[2,28,6683], // est.
 krs:[3,15,448], // est.
 krt:[2,4,13],
 krv:[1,3,227], // est.
 krw:[0,0,30], // est.
 krz:[0,0,9], // est.
 ksc:[1,10,199], // est.
 ksd:[1,3,1011], // est.
 ksl:[0,0,13], // est.
 ksr:[0,0,30], // est.
 kss:[0,0,11], // est.
 ksv:[1,2,227], // est.
 ktk:[1,2,427], // est.
 ktl:[0,0,274], // est.
 ktm:[8,4,223],
 ktu:[0,0,274], // est.
 ktw:[3,25,2743], // est.
 kuf:[3,39,6683], // est.
 kul:[20,210,434],
 kun:[1,13,190], // est.
 kuo:[1,5,427], // est.
 kvc:[1,2,147], // est.
 kvg:[0,0,46], // est.
 kvx:[1,12,6683], // est.
 kwi:[3,2,91],
 kwk:[0,0,46], // est.
 kwl:[0,0,274], // est.
 kwn:[0,0,12], // est.
 kwz:[1,3,57], // est.
 kyu:[1,2,889], // est.
 kyv:[33,506,2342],
 kyz:[1,3,6683], // est.
 kzi:[1,2,307], // est.
 kzn:[3,43,6683], // est.
 lad:[8,27,79],
 lae:[1,4,46], // est.
 lag:[13,279,304],
 lai:[0,0,18], // est.
 lam:[1,3,307], // est.
 lan:[1,3,33300], // est.
 laq:[0,0,34], // est.
 lar:[1,7,307], // est.
 lau:[0,0,56], // est.
 lax:[44,939,33300],
 lbc:[1,4,775], // est.
 lbo:[0,0,57], // est.
 lbq:[0,0,12], // est.
 lbs:[0,0,23], // est.
 lbv:[4,11,12],
 lca:[1,6,139], // est.
 lce:[0,0,126], // est.
 lch:[0,0,158], // est.
 lcj:[2,24,2743], // est.
 lcn:[5,12,1209],
 ldb:[3,7,9693],
 ldi:[0,0,124], // est.
 ldn:[0,0,8], // est.
 ldp:[0,0,7], // est.
 led:[3,133,6683], // est.
 leg:[0,0,10], // est.
 lek:[0,0,20], // est.
 lep:[0,0,126], // est.
 let:[0,0,598], // est.
 lev:[0,0,23], // est.
 lfa:[0,0,304], // est.
 lfw:[1,4,11],
 lgq:[0,0,287], // est.
 lgt:[0,0,16], // est.
 lgu:[0,0,296], // est.
 lht:[1,5,427], // est.
 lia:[0,0,57], // est.
 lil:[4,24,2249], // pulled 2026-11-06, Tourcoing and Roubaix included
 lim:[12,156,267],
 lio:[0,0,128], // est.
 lir:[0,0,128], // est.
 lis:[9,129,187],
 lit:[2,6,33300], // est.
 ljd:[1,2,9693],
 lju:[9,34,270],
 lkf:[0,0,30], // est.
 lkj:[0,0,304], // est.
 lkn:[0,0,350], // est.
 lks:[0,0,20], // est.
 lkv:[1,3,227], // est.
 lla:[1,4,1011], // est.
 lls:[1,4,448], // est.
 llw:[0,5,36], // est.
 lly:[0,0,1827], // est.
 lmc:[1,10,139], // est.
 lmu:[0,0,274], // est.
 lng:[0,0,46], // est.
 lnk:[1,3,33300], // est.
 lnn:[0,0,35], // est.
 lnx:[1,8,6683], // est.
 lnz:[3,11,860],
 lob:[0,0,39], // est.
 loh:[0,0,287], // est.
 lok:[0,0,274], // est.
 lon:[100,2588,4027],
 lou:[0,0,23], // est.
 lpb:[1,2,71],
 lpg:[1,4,1357], // est.
 lph:[0,0,126], // est.
 lpi:[1,5,1011], // est.
 lpk:[1,13,6683], // est.
 lpp:[1,3,427], // est.
 lpz:[0,0,814], // est.
 lrd:[2,24,33300],
 lri:[0,0,187], // est.
 lsa:[0,0,24], // est.
 lsc:[0,0,450], // est.
 lsn:[4,32,1209],
 lst:[3,11,1209],
 lta:[0,0,23], // est.
 ltg:[0,0,158], // est.
 lth:[0,0,8], // est.
 ltq:[0,0,296], // est.
 lts:[0,0,158], // est.
 ltx:[0,0,287], // est.
 lun:[4,3,24],
 luo:[0,0,79], // est.
 lup:[0,0,37], // est.
 luq:[1,4,1357], // est.
 lut:[1,9,2342], // est.
 luz:[1,14,2743], // est.
 lvc:[1,2,889], // est.
 lvs:[7,86,33300], // est.
 lwo:[2,26,2342], // est.
 lwr:[2,21,1827],
 lxr:[0,0,97], // est.
 lys:[1,84,2249],
 lzh:[1,2,124], // est.
 lzn:[0,0,296], // est.
 maa:[20,374,6412],
 mac:[0,0,274], // est.
 mad:[31,578,1341],
 mae:[0,0,37], // est.
 mah:[0,0,30], // est.
 mai:[0,0,10], // est.
 maj:[0,0,12],
 mak:[0,0,23], // est.
 mam:[0,0,20], // est.
 man:[29,353,4027],
 mao:[7,15,9693],
 mar:[1,4,296], // est.
 mas:[1,3,97], // est.
 mat:[0,0,57], // est.
 mau:[0,0,97], // est.
 max:[0,0,23], // est.
 maz:[0,0,13], // est.
 mba:[4,176,274],
 mbd:[0,0,879], // est.
 mbi:[2,8,124], // est.
 mbl:[0,0,274], // est.
 mbp:[0,0,267], // est.
 mbq:[0,0,71], // est.
 mby:[0,0,5], // est.
 mch:[0,0,287], // est.
 mck:[1,3,33300], // est.
 mco:[1,3,4], // est.
 mcp:[2,0,9693],
 mcr:[0,0,16], // est.
 mct:[3,25,45], // Equinix MC1 and WCS; presences est.
 mcx:[2,16,6683], // est.
 mcz:[1,5,9693],
 mde:[2,18,598],
 mdf:[0,0,1], // est.
 mdg:[0,0,46], // est.
 mdi:[0,0,304], // est.
 mdj:[0,0,30], // est.
 mdk:[0,0,57], // est.
 mdl:[0,0,1827], // est.
 mdo:[0,0,53], // est.
 mdu:[0,0,46], // est.
 mdz:[1,4,1357], // est.
 mee:[0,0,16], // est.
 meg:[0,0,79], // est.
 mel:[20,395,3196],
 mem:[4,18,33300], // est.
 men:[0,0,11], // est.
 meu:[0,0,274], // est.
 mex:[18,122,814],
 mfe:[4,56,33300], // est.
 mfr:[1,4,33300],
 mft:[0,0,11], // est.
 mga:[1,2,35], // est.
 mgb:[2,3,3705],
 mgf:[4,9,9693],
 mgg:[0,0,124], // est.
 mgm:[1,4,33300], // est.
 mgq:[1,0,24],
 mgs:[1,2,6683], // est.
 mha:[0,0,8], // est.
 mhi:[0,0,124], // est.
 mhk:[0,0,11], // est.
 mia:[27,553,33300],
 mid:[4,12,814],
 mig:[0,0,274], // est.
 mik:[1,2,427], // est.
 mil:[29,728,1534],
 min:[0,0,9], // est.
 mir:[0,0,30], // est.
 miu:[0,0,304], // est.
 mjc:[0,0,32], // est.
 mjl:[0,0,12], // est.
 mjm:[2,8,57], // est.
 mjn:[0,0,25], // est.
 mjr:[0,0,1341], // est.
 mjt:[1,2,307], // est.
 mjv:[5,18,1341],
 mkb:[0,0,9], // est.
 mke:[7,25,33300], // est.
 mkh:[0,0,11], // est.
 mkl:[1,6,369], // est.
 mkn:[0,0,22], // est.
 mkp:[1,4,6683], // est.
 mku:[0,0,12], // est.
 mky:[0,0,18], // est.
 mla:[3,10,43], // est.
 mle:[1,3,15], // est.
 mlm:[1,2,814], // est.
 mlz:[0,0,53], // est.
 mmk:[2,4,6683], // est.
 mmx:[4,18,1011], // est.
 mna:[0,0,53], // est.
 mng:[0,0,33], // est.
 mnl:[17,352,750],
 mnr:[0,0,24], // est.
 mny:[0,0,18], // est.
 moc:[0,0,598], // est.
 moh:[0,0,39], // est.
 mol:[1,2,448], // est.
 mop:[1,1,33300],
 mos:[49,632,6683],
 mpa:[0,0,22], // est.
 mpd:[0,0,124], // est.
 mpl:[0,0,39], // est.
 mpm:[7,20,36],
 mpv:[0,0,33300], // est.
 mqc:[1,2,1424], // est.
 mqg:[0,0,267], // est.
 mqp:[1,3,879], // est.
 mqq:[0,0,18], // est.
 mqv:[0,0,16], // est.
 mqx:[1,3,10], // est.
 mra:[1,3,34], // est.
 mrc:[0,0,53], // est.
 mrd:[0,0,296], // est.
 mrg:[0,0,274], // est.
 mrj:[1,2,190], // est.
 mrl:[0,0,274], // est.
 mrn:[0,0,22], // est.
 mrs:[8,273,2249],
 mru:[3,20,60], // est.
 mrv:[0,0,9], // est.
 mrz:[0,0,34], // est.
 msa:[0,0,24], // est.
 msg:[0,0,39], // est.
 msi:[0,0,16], // est.
 msk:[0,0,12], // est.
 msn:[3,15,33300], // est.
 msq:[2,7,107],
 mss:[0,0,18], // est.
 mst:[1,11,1827],
 msu:[0,3,11], // est.
 msw:[0,0,1], // est.
 msy:[3,16,33300], // est.
 msz:[0,0,79], // est.
 mtg:[0,0,35], // est.
 mtl:[35,283,2595],
 mtn:[1,2,889], // est.
 mtp:[1,3,33300], // est.
 mtr:[0,0,598], // est.
 mty:[5,27,814],
 mtz:[0,0,37], // est.
 mub:[0,0,39], // est.
 muc:[22,230,3705],
 mun:[0,0,296], // est.
 muz:[0,0,124], // est.
 mvb:[0,0,12], // est.
 mvd:[1,2,53],
 mvo:[0,0,18], // est.
 mvp:[0,0,598], // est.
 mvq:[1,14,107], // est.
 mvr:[0,0,34], // est.
 mvz:[0,0,37], // est.
 mwr:[0,0,9], // est.
 mwt:[0,0,274], // est.
 mwz:[2,8,124], // est.
 mxj:[0,0,304], // est.
 mxl:[1,2,814], // est.
 mya:[0,0,35], // est.
 myc:[0,0,296], // est.
 myg:[0,0,9], // est.
 myk:[0,0,5], // est.
 myw:[0,0,124], // est.
 mza:[0,0,16], // est.
 mzb:[0,0,34], // est.
 mzg:[0,0,103], // est.
 mzi:[0,0,11], // est.
 mzl:[0,0,598], // est.
 mzn:[0,0,34], // est.
 mzz:[2,1,3705],
 naa:[0,0,16], // est.
 nab:[0,0,30], // est.
 nae:[0,0,20], // est.
 nal:[1,6,6683], // est.
 nam:[0,0,8], // est.
 nap:[1,8,1534],
 nas:[1,4,20], // est.
 nat:[1,3,9693],
 nbo:[9,283,274],
 nch:[0,0,1209], // est.
 ncl:[1,3,33300], // est.
 ncm:[0,0,126], // est.
 ndb:[0,0,10], // est.
 nde:[0,0,274], // est.
 ndj:[1,1,18],
 ndl:[0,0,5], // est.
 ndt:[0,0,79], // est.
 ndu:[0,0,22], // est.
 nge:[0,0,34], // est.
 ngz:[0,0,9], // est.
 nhl:[0,0,13], // est.
 nic:[1,3,139],
 nim:[1,3,10], // est.
 njb:[0,0,124], // est.
 nkc:[1,3,10], // est.
 nkr:[0,0,22], // est.
 nla:[1,3,24], // est.
 nlg:[0,0,124], // est.
 nlt:[0,0,34], // est.
 nlv:[2,18,2342], // est.
 nmr:[1,11,443],
 nnk:[0,0,7], // est.
 nnm:[1,2,6683], // est.
 nol:[0,0,5], // est.
 nou:[2,2,19],
 npe:[0,0,755], // est.
 npl:[0,0,755], // est.
 nqn:[1,4,1357], // est.
 nqz:[2,3,284],
 nrk:[0,0,274], // est.
 nsa:[1,14,227], // est.
 nsi:[3,6,61],
 nsn:[0,0,755], // est.
 nte:[1,3,2249], // est.
 ntr:[1,3,199], // est.
 nuk:[0,0,2], // est.
 nuu:[1,3,274], // est.
 nva:[0,0,598], // est.
 nvg:[1,6,6683], // est.
 nwa:[0,0,7], // est.
 nyc:[96,1322,33300],
 nyi:[1,5,369], // est.
 nym:[0,0,274], // est.
 nyo:[1,2,1011], // est.
 nyr:[0,0,274], // est.
 nyt:[0,0,173], // est.
 nyz:[0,0,34], // est.
 nze:[0,0,20], // est.
 oax:[0,0,814], // est.
 obc:[0,0,5], // est.
 obo:[0,0,5], // est.
 occ:[0,0,287], // est.
 oco:[0,0,35], // est.
 oct:[0,0,126], // est.
 odj:[0,0,16], // est.
 odn:[0,0,32], // est.
 odo:[5,32,33300], // est.
 ods:[3,46,2342], // est.
 oeb:[0,0,16], // est.
 oel:[1,8,6683], // est.
 ogx:[0,0,16], // est.
 ogz:[1,8,6683], // est.
 okc:[4,18,33300], // est.
 olk:[0,0,274], // est.
 olm:[0,0,33300], // est.
 olo:[1,4,775], // est.
 oma:[8,98,33300], // est.
 ome:[0,0,33300], // est.
 omr:[1,8,1424], // est.
 oms:[2,28,6683], // est.
 omu:[0,0,22], // est.
 onv:[0,0,7], // est.
 onx:[0,0,158], // est.
 oos:[5,22,443],
 opo:[3,15,187], // est.
 opw:[0,0,22], // est.
 opz:[1,5,2743], // est.
 orb:[1,5,1011], // est.
 orf:[3,17,33300], // est.
 ork:[1,15,350],
 orl:[0,0,2249], // est.
 orn:[2,8,16], // est.
 oru:[0,0,71], // est.
 orz:[0,0,38], // est.
 osa:[19,229,1330],
 osd:[1,2,1011], // est.
 osg:[0,0,304], // est.
 osh:[0,0,22], // est.
 osi:[1,4,147], // est.
 osl:[20,209,448],
 osr:[1,12,775], // est.
 otj:[0,0,22], // est.
 otp:[0,0,22], // est.
 ott:[6,21,2595],
 oua:[3,8,33],
 oud:[1,3,39], // est.
 oue:[0,0,9], // est.
 ouh:[0,0,33], // est.
 oul:[1,9,427], // est.
 ouz:[0,0,10], // est.
 ovb:[3,54,6683], // est.
 ovd:[0,0,1341], // est.
 oxb:[1,2,2], // est.
 oye:[0,0,12], // est.
 ozh:[2,25,2342], // est.
 pah:[2,10,33300],
 pan:[8,26,158],
 pap:[0,3,14], // est.
 par:[77,1528,2249],
 pbc:[1,0,814],
 pbh:[3,2,43],
 pbm:[2,8,7],
 pbr:[0,0,103], // est.
 pch:[0,0,814], // est.
 pcl:[0,0,267], // est.
 pcn:[0,0,0], // est.: no network of its own
 pcr:[0,0,598], // est.
 pcv:[1,3,227], // est.
 pda:[0,0,598], // est.
 pde:[1,2,256], // est.
 pdl:[1,3,187], // est.
 pdu:[0,0,53], // est.
 pdv:[1,14,889], // est.
 pdx:[28,166,33300], // est.
 ped:[1,4,775], // est.
 pee:[2,26,6683], // est.
 peg:[1,6,1534],
 pei:[0,0,598], // est.
 pek:[10,15,6717],
 pel:[0,0,126], // est.
 pem:[0,0,267], // est.
 per:[12,248,3196],
 pes:[1,7,6683], // est.
 pez:[1,13,6683], // est.
 pfo:[1,3,139], // est.
 pgi:[0,0,124], // est.
 phc:[2,8,304], // est.
 phe:[1,3,3196], // est.: one carrier-neutral facility
 phl:[18,128,33300],
 phx:[26,279,33300],
 pil:[0,0,124], // est.
 pir:[0,0,33300], // est.
 pit:[15,94,33300], // est.
 piu:[1,4,267], // est.
 pjc:[0,0,124], // est.
 pje:[1,8,1424], // est.
 pkc:[1,2,6683], // est.
 pko:[0,0,20], // est.
 pkp:[1,2,124], // est.
 pkv:[1,5,6683], // est.
 pkw:[0,0,39], // est.
 plb:[1,4,889], // est.
 plk:[0,0,22], // est.
 plp:[0,0,158], // est.
 plv:[1,12,2342], // est.
 plw:[1,2,256], // est.
 pmc:[0,0,450], // est.
 pmi:[1,1,1341],
 pmo:[3,46,1534],
 pmr:[0,0,755], // est.
 pmw:[3,8,9693],
 pna:[0,0,1341], // est.
 pnd:[0,0,38], // est.
 pnh:[9,18,160],
 pni:[1,0,6], // est.
 pnm:[0,0,158], // est.
 pnp:[0,0,46], // est.
 pnq:[1,3,889], // est.
 pnr:[2,8,9], // est.
 pnt:[1,4,1424], // est.
 pnz:[1,4,190], // est.
 poa:[22,120,9693],
 pob:[0,0,20], // est.
 pog:[0,0,12], // est.
 poi:[0,0,71], // est.
 pol:[0,0,36], // est.
 pom:[2,0,46],
 poo:[1,3,879], // est.
 por:[1,4,427], // est.
 pos:[2,10,35], // est.
 pot:[2,3,3705],
 pov:[1,4,199], // est.
 poz:[2,20,2743], // est.
 ppg:[0,0,2],
 ppn:[0,0,598], // est.
 ppt:[0,0,6],
 pra:[1,4,1357], // est.
 prg:[24,336,775],
 prl:[1,2,139], // est.
 prn:[1,2,256], // est.
 prq:[1,2,227], // est.
 prr:[0,0,2595], // est.
 prt:[1,2,227], // est.
 pry:[8,102,1600],
 psd:[1,3,97], // est.
 pso:[1,4,598], // est.
 pss:[1,4,1357], // est.
 ptg:[0,0,187], // est.
 ptn:[0,0,128], // est.
 pto:[1,1,20],
 pts:[1,6,1424], // est.
 pun:[0,0,267], // est.
 puq:[1,4,450], // est.
 puz:[0,0,35], // est.
 pvd:[3,10,33300], // est.
 pvh:[3,4,9693],
 pvn:[0,0,158], // est.
 pvo:[0,0,287], // est.
 pvs:[0,0,6683], // est.
 pwm:[3,13,33300],
 pyh:[0,0,296], // est.
 pza:[0,0,18], // est.
 pzb:[1,3,879], // est.
 pzd:[1,3,889], // est.
 pzg:[1,2,147], // est.
 pzi:[1,2,147], // est.
 pzn:[1,7,775], // est.
 pzo:[0,0,1534], // est.
 pzq:[0,0,287], // est.
 pzu:[0,0,13], // est.
 pzv:[1,2,227], // est.
 qaq:[0,0,2], // est.
 qch:[0,0,103], // est.
 qcn:[0,0,11], // est.
 qcy:[3,6,33300], // est.
 qen:[0,0,97], // est.
 qgy:[1,6,369], // est.
 qmn:[0,0,13], // est.
 qow:[1,3,304], // est.
 qpj:[1,6,369], // est.
 qro:[11,144,814],
 qsf:[1,3,16], // est.
 qth:[0,0,11], // est.
 quo:[1,3,304], // est.
 qzd:[1,7,369], // est.
 rai:[1,3,8], // est.
 rak:[2,8,39], // est.
 rao:[6,3,9693],
 rba:[2,2,98],
 rbb:[0,0,287], // est.
 rbk:[0,0,13], // est.
 rbp:[0,0,18], // est.
 rbr:[0,0,9693],
 rbt:[0,0,274], // est.
 rbx:[0,0,23], // est.
 rcg:[0,0,450], // est.
 rch:[0,0,598], // est.
 rcm:[0,0,755], // est.
 rdu:[6,30,33300], // est.
 rec:[6,31,9693],
 rek:[15,51,93],
 ren:[1,14,6683], // est.
 rer:[0,0,103], // est.
 res:[0,0,1357], // est.
 rgl:[0,0,1357], // est.
 rha:[0,0,53], // est.
 ria:[2,2,9693],
 ric:[5,25,33300], // est.
 rio:[33,577,9693],
 riv:[0,0,35], // est.
 rix:[8,60,330], // 8 listed, Perses 2 has 19 networks; presences est.
 rjk:[1,5,147], // est.
 rjl:[0,0,1341], // est.
 rkv:[1,2,256], // est.
 rlp:[1,2,33300], // est.
 rlz:[0,0,16], // est.
 rmg:[0,0,9], // est.
 rmr:[0,0,274], // est.
 rmt:[0,0,39], // est.
 rmv:[1,4,1424], // est.
 rno:[5,22,33300],
 rns:[1,3,2249], // est.
 rob:[1,2,18],
 rom:[12,213,1534],
 ror:[0,0,4],
 rov:[3,38,6683], // est.
 rpl:[1,2,256], // est.
 rsa:[0,0,1357], // est.
 rse:[1,6,889], // est.
 rsi:[1,3,1424], // est.
 rso:[0,0,10], // est.
 rtb:[0,0,126], // est.
 ruh:[8,29,220],
 run:[3,15,15], // est.
 rut:[0,0,9], // est.
 ruy:[0,0,9], // est.
 rvn:[1,3,427], // est.
 rvy:[0,0,53], // est.
 rwm:[0,0,34], // est.
 rwn:[1,10,2342], // est.
 rws:[0,0,1357], // est.
 rze:[1,8,2743], // est.
 rzg:[1,2,889], // est.
 rzn:[1,13,6683], // est.
 sab:[1,2,227], // est.
 sac:[6,30,33300], // est.
 sad:[0,0,16], // est.
 sae:[0,0,32], // est.
 saf:[0,0,33300], // est.
 sah:[1,0,6],
 sak:[1,2,93], // est.
 sal:[1,2,56], // est.
 sao:[70,1875,9693],
 sap:[1,4,126], // est.
 sau:[0,0,53], // est.
 sba:[0,0,16], // est.
 sbh:[0,0,126], // est.
 sbo:[1,2,448], // est.
 sbz:[1,6,1424], // est.
 scj:[0,0,598], // est.
 scl:[36,274,450],
 scn:[1,3,3705],
 scq:[0,0,1341], // est.
 scr:[0,0,296], // est.
 scs:[0,0,296], // est.
 scv:[1,4,1424], // est.
 scw:[1,6,6683], // est.
 scy:[0,0,287], // est.
 sdd:[0,0,79], // est.
 sde:[0,0,1357], // est.
 sdg:[0,0,124], // est.
 sdh:[0,0,23], // est.
 sdo:[11,35,33300], // est.
 sdq:[4,25,90], // est.
 sdr:[0,0,1341], // est.
 sdt:[1,4,287], // est.
 sdv:[0,0,158], // est.
 sea:[37,539,33300],
 seb:[0,0,34], // est.
 sel:[1,2,93], // est.
 seo:[0,0,32], // est.
 sey:[0,0,10], // est.
 sez:[1,4,20], // est.
 sfa:[1,3,30], // est.
 sfd:[0,0,296], // est.
 sfg:[0,0,56], // est.
 sfh:[1,4,369], // est.
 sfn:[1,4,1357], // est.
 sfo:[14,100,33300], // est.
 sfu:[1,2,1424], // est.
 sfw:[0,0,124], // est.
 sfy:[0,0,296], // est.
 sgd:[0,0,124], // est.
 sgf:[1,6,33300],
 sgg:[1,9,33300],
 sgh:[1,3,443], // est.
 sgl:[2,11,1209],
 sgn:[6,36,1068],
 sgu:[0,0,11], // est.
 sgx:[0,0,124], // est.
 sha:[11,27,6717],
 shf:[1,0,1209],
 shg:[0,0,97], // est.
 shk:[1,3,124], // est.
 shm:[1,3,889], // est.
 sho:[0,0,97], // est.
 shy:[0,0,124], // est.
 sib:[1,2,147], // est.
 sid:[0,0,30], // est.
 sii:[0,0,9], // est.
 sij:[0,0,13], // est.
 sik:[1,2,147], // est.
 sin:[58,1271,782],
 sio:[0,0,1209], // est.
 sis:[0,0,2], // est.
 siu:[0,0,5], // est.
 sjb:[0,0,124], // est.
 sjc:[57,1048,33300],
 sje:[0,0,598], // est.
 sjj:[1,2,46],
 sjm:[0,0,296], // est.
 sjo:[8,6,128],
 sjp:[2,4,9693],
 sju:[5,40,60], // est.
 sjy:[0,0,53], // est.
 skg:[3,38,307], // est.
 skj:[1,2,448], // est.
 skk:[0,0,16], // est.
 sko:[0,0,304], // est.
 skp:[4,8,60],
 skx:[1,8,6683], // est.
 sla:[0,0,1357], // est.
 slb:[1,2,147], // est.
 slc:[22,202,33300],
 sle:[1,2,33300], // est.
 slg:[1,2,369], // est.
 sli:[0,0,24], // est.
 sll:[1,2,814], // est.
 slm:[0,0,103], // est.
 sln:[0,0,30], // est.
 slo:[1,2,1424], // est.
 slp:[2,1,814],
 slq:[1,3,1424], // est.
 sls:[1,2,889], // est.
 slt:[1,4,1209],
 slu:[0,2,8], // est.
 slv:[1,4,889], // est.
 sly:[1,2,6683], // est.
 slz:[1,6,9693],
 smb:[0,0,79], // est.
 smd:[1,3,227], // est.
 smg:[0,0,103], // est.
 sml:[1,2,889], // est.
 smo:[0,0,35], // est.
 smr:[1,3,10], // est.
 smt:[0,0,598], // est.
 smv:[0,0,56], // est.
 smx:[0,0,10], // est.
 snc:[0,0,35], // est.
 sni:[0,0,18], // est.
 snj:[1,3,427], // est.
 snq:[0,0,18], // est.
 sns:[1,8,1209],
 snt:[5,42,33300], // est.
 sof:[15,451,889],
 sok:[0,0,11], // est.
 sol:[0,0,103], // est.
 som:[1,2,227], // est.
 sor:[1,2,529], // est.
 sou:[0,0,16], // est.
 spi:[1,2,33300], // est.
 spn:[1,1,1],
 spo:[0,0,860], // est.
 spp:[0,0,79], // est.
 spu:[1,7,147], // est.
 spy:[0,0,124], // est.
 sqq:[1,4,190], // est.
 src:[0,0,126], // est.
 sre:[0,0,71], // est.
 srg:[0,0,7], // est.
 srh:[0,0,18], // est.
 srm:[1,2,227], // est.
 srn:[0,0,1209], // est.
 srw:[0,0,39], // est.
 srx:[0,0,34], // est.
 ssa:[13,44,9693],
 ssg:[1,1,7],
 sso:[0,0,56], // est.
 ssp:[0,0,56], // est.
 ssy:[0,0,79], // est.
 sta:[0,0,56], // est.
 stb:[0,0,187], // est.
 stc:[0,0,56], // est.
 ste:[0,0,287], // est.
 stg:[18,63,3705],
 stk:[0,0,13], // est.
 stl:[9,90,33300], // est.
 stm:[0,0,187], // est.
 sto:[31,539,1011],
 stp:[10,90,33300], // est.
 stt:[1,3,8], // est.
 stw:[1,11,6683], // est.
 suj:[1,4,1424], // est.
 sun:[0,0,124], // est.
 sus:[1,3,30], // est.
 sut:[1,5,227], // est.
 suu:[0,0,124], // est.
 suv:[0,0,23],
 sux:[2,8,33300],
 suz:[1,3,97], // est.
 svc:[0,0,56], // est.
 svd:[0,2,6], // est.
 svg:[2,14,448],
 svp:[0,0,79], // est.
 svq:[2,15,1341],
 svx:[3,51,6683], // est.
 swp:[0,0,22], // est.
 swr:[1,1,3705],
 swz:[0,0,1209], // est.
 sxb:[2,54,2249],
 sxk:[1,2,369], // est.
 sxn:[0,0,39], // est.
 sya:[0,0,274], // est.
 syd:[40,979,3196],
 syk:[0,0,158], // est.
 szg:[5,29,860],
 szk:[1,3,369], // est.
 szr:[1,6,889], // est.
 szt:[1,3,369], // est.
 szy:[1,7,2743], // est.
 szz:[2,16,2743], // est.
 tab:[0,0,124], // est.
 tag:[2,8,39], // est.
 tan:[1,3,97], // est.
 tas:[7,3,140],
 taw:[0,0,53], // est.
 tbg:[1,2,448], // est.
 tbp:[0,0,267], // est.
 tbs:[4,15,185],
 tbt:[0,0,11], // est.
 tbu:[0,0,5],
 tbw:[1,7,6683], // est.
 tby:[0,0,39], // est.
 tca:[0,0,450], // est.
 tcb:[0,0,12], // est.
 tce:[1,3,1424], // est.
 tci:[3,30,1341], // est.
 tcm:[0,0,124], // est.
 tcn:[1,2,199], // est.
 tcq:[0,0,267], // est.
 tdd:[0,0,71], // est.
 tdj:[0,0,5], // est.
 tdn:[0,0,11], // est.
 tdu:[0,0,53], // est.
 teb:[0,0,16], // est.
 tel:[1,2,190], // est.
 ten:[0,0,33], // est.
 tey:[0,0,11], // est.
 tgd:[2,4,21], // est.
 tgj:[1,3,1424], // est.
 tgm:[1,6,1424], // est.
 tgr:[1,2,190], // est.
 tgs:[1,2,889], // est.
 tgt:[0,0,124], // est.
 tgu:[1,4,126], // est.
 tgv:[1,3,1424], // est.
 tgz:[0,0,814], // est.
 the:[2,1,9693],
 thr:[2,2,950],
 thz:[0,0,10], // est.
 tia:[6,22,124],
 tid:[0,0,16], // est.
 tie:[0,0,23], // est.
 tij:[0,0,10], // est.
 tik:[0,0,6683], // est.
 tin:[0,0,16], // est.
 tio:[0,0,16], // est.
 tip:[0,0,34], // est.
 tis:[0,0,16], // est.
 tiz:[0,0,46], // est.
 tja:[0,0,71], // est.
 tjh:[0,0,126], // est.
 tjm:[2,21,6683], // est.
 tkd:[1,3,124], // est.
 tkq:[0,0,124], // est.
 tku:[1,8,427], // est.
 tla:[1,12,6683], // est.
 tlb:[0,0,10], // est.
 tlc:[2,2,814],
 tle:[0,0,25], // est.
 tlh:[1,3,33300], // est.
 tll:[7,80,256],
 tlo:[0,0,1341], // est.
 tls:[1,18,2249],
 tlv:[14,120,454], // est. (Petah Tikva and Tel Aviv: the MED-1 towers and friends)
 tlx:[0,0,814], // est.
 tmc:[1,3,16], // est.
 tml:[1,3,124], // est.
 tmm:[0,0,25], // est.
 tmp:[3,25,427], // est.
 tmr:[0,0,16], // est.
 tms:[0,0,2], // est.
 tmz:[1,13,1424], // est.
 tna:[0,0,287], // est.
 tnj:[0,0,598], // est.
 tnl:[1,10,2342], // est.
 tnr:[1,4,25], // est.
 tns:[0,0,7], // est.
 tnt:[1,3,1534],
 tob:[0,0,34], // est.
 toe:[0,0,30], // est.
 tof:[1,14,6683], // est.
 toi:[0,0,23], // est.
 tok:[58,917,1330],
 tom:[0,0,11], // est.
 top:[1,2,33300], // est.
 tor:[46,509,2595],
 tos:[1,3,448], // est.
 tot:[0,0,103], // est.
 tou:[0,0,16], // est.
 tpa:[13,74,33300], // est.
 tpe:[15,274,500],
 tpq:[0,0,814], // est.
 tpz:[0,0,16], // est.
 trd:[1,9,448], // est.
 trg:[0,0,755], // est.
 tri:[1,2,307], // est.
 trj:[0,0,296], // est.
 trn:[7,45,1534],
 trs:[1,1,1534],
 trt:[2,6,256], // est.
 tru:[1,4,267], // est.
 trv:[1,3,199], // est.
 trw:[1,0,6], // est.
 tsi:[0,0,57], // est.
 tsv:[1,2,3196], // est.
 ttb:[1,3,369], // est.
 tte:[0,0,36], // est.
 ttn:[1,3,33300], // est.
 ttw:[0,0,30], // est.
 tua:[0,0,287], // est.
 tub:[0,0,18], // est.
 tuc:[1,4,1357], // est.
 tud:[0,0,23], // est.
 tul:[7,32,33300], // est.
 tun:[2,0,30],
 tus:[3,27,33300], // est.
 tuv:[0,0,296], // est.
 tyt:[0,0,53], // est.
 tzo:[1,3,16], // est.
 uah:[0,0,304], // est.
 uaq:[0,0,1357], // est.
 ubr:[0,0,34], // est.
 uch:[0,0,158], // est.
 ucn:[0,0,18], // est.
 uel:[0,0,36], // est.
 ufa:[2,29,6683], // est.
 ugo:[0,0,79], // est.
 uib:[0,0,598], // est.
 uio:[9,16,287],
 uln:[3,20,82], // est.
 ulu:[0,0,71], // est.
 ulv:[2,16,6683], // est.
 ume:[1,4,1011], // est.
 umy:[1,11,2342], // est.
 upl:[1,8,1011], // est.
 ure:[1,2,256], // est.
 uro:[3,12,2249],
 urs:[1,11,6683], // est.
 ush:[0,0,1357], // est.
 usi:[0,0,8], // est.
 ust:[1,4,775], // est.
 usu:[0,0,56], // est.
 utc:[4,38,1827],
 utq:[1,2,190], // est.
 uud:[1,11,6683], // est.
 uus:[1,3,6683], // est.
 uvl:[0,0,97], // est.
 uyl:[0,0,13], // est.
 uzh:[1,5,2342], // est.
 uzi:[1,2,227], // est.
 vaa:[1,3,427], // est.
 vai:[0,0,46], // est.
 van:[13,214,2595],
 vap:[1,4,450], // est.
 var:[1,14,889], // est.
 vav:[1,2,227], // est.
 vby:[1,2,1011], // est.
 vce:[0,0,1534], // est.
 vdc:[0,0,187], // est.
 vdm:[0,0,1357], // est.
 vdn:[1,2,889], // est.
 vds:[1,2,448], // est.
 vdz:[4,7,25],
 vej:[1,3,529], // est.
 vga:[1,2,256], // est.
 vgd:[1,8,6683], // est.
 vgr:[1,3,147], // est.
 vhc:[0,0,79], // est.
 vhy:[0,0,124], // est.
 vib:[1,2,529], // est.
 vie:[30,377,860],
 vin:[1,15,2342], // est.
 vir:[1,2,147], // est.
 vit:[0,0,1341], // est.
 vix:[6,30,9693],
 vjb:[0,0,36], // est.
 vjd:[1,2,256], // est.
 vjm:[0,0,18], // est.
 vlc:[5,41,1341],
 vli:[1,2,15],
 vll:[0,0,1341], // est.
 vlm:[1,9,6683], // est.
 vln:[1,4,296], // est.
 vlr:[1,3,124], // est.
 vno:[11,52,190],
 vog:[2,26,6683], // est.
 voz:[2,26,6683], // est.
 vpe:[0,0,79], // est.
 vpy:[0,0,36], // est.
 vrc:[1,2,889], // est.
 vrh:[0,0,8], // est.
 vrj:[1,2,227], // est.
 vrl:[0,0,187], // est.
 vrr:[0,0,124], // est.
 vru:[1,2,256], // est.
 vsa:[1,1,814], // est.
 vse:[0,0,187], // est.
 vsl:[1,2,1424], // est.
 vst:[1,6,1011], // est.
 vtb:[1,15,107], // est.
 vte:[3,1,45],
 vtn:[1,3,889], // est.
 vuk:[1,2,147], // est.
 vup:[0,0,598], // est.
 vvc:[0,0,598], // est.
 vvi:[0,0,71], // est.
 vvo:[5,25,6683], // est.
 vvz:[0,0,16], // est.
 vww:[0,0,124], // est.
 vxc:[0,0,36], // est.
 vxo:[1,3,1011], // est.
 vzd:[1,2,147], // est.
 vzp:[1,2,369], // est.
 waa:[0,0,124], // est.
 wab:[0,0,46], // est.
 was:[3,20,33300], // est.
 waw:[25,855,2743],
 wdh:[1,2,22],
 wfi:[0,0,25], // est.
 wie:[2,1,3705],
 wjr:[0,0,274], // est.
 wlg:[13,80,755],
 wot:[0,0,274], // est.
 wre:[0,0,755], // est.
 wro:[2,24,2743], // est.
 wuu:[0,0,23], // est.
 wwk:[0,0,46], // est.
 xal:[0,0,814], // est.
 xls:[0,0,23], // est.
 xms:[0,0,287], // est.
 xud:[0,0,24], // est.
 yai:[0,0,450], // est.
 yeg:[5,15,2595],
 yfb:[0,0,2595], // est.
 yfc:[0,0,2595], // est.
 yks:[1,9,6683], // est.
 ymb:[0,0,23], // est.
 yng:[0,0,304], // est.
 yol:[0,0,304], // est.
 yor:[0,0,126], // est.
 yqb:[1,6,2595],
 yqm:[1,17,2595],
 yqr:[2,4,2595],
 ysc:[0,0,126], // est.
 ysj:[2,4,2595],
 ywg:[8,48,2595],
 yxe:[4,18,2595],
 yxy:[0,0,2595], // est.
 yyg:[1,1,2595],
 yyj:[1,1,2595],
 yyt:[0,0,2595], // est.
 yzf:[0,0,2595], // est.
 zad:[1,3,147], // est.
 zag:[6,59,147],
 zal:[1,4,450], // est.
 zaw:[0,0,34], // est.
 zaz:[0,0,1341], // est.
 zcl:[0,0,814], // est.
 zco:[1,4,450], // est.
 zcp:[0,0,103], // est.
 zct:[0,0,56], // est.
 zeg:[1,2,369], // est.
 zgh:[0,0,30], // est.
 zgz:[1,3,97], // est.
 zht:[1,11,2342], // est.
 zhy:[1,3,6717], // est.
 zig:[0,0,23], // est.
 zin:[0,0,33], // est.
 zip:[0,0,598], // est.
 zjc:[1,2,227], // est.
 zjk:[2,5,6717], // est.
 zln:[1,3,775], // est.
 zlu:[1,2,1424], // est.
 zlx:[0,0,13], // est.
 zmr:[0,0,287], // est.
 znd:[0,0,10], // est.
 zre:[1,3,227], // est.
 zrh:[38,535,1209],
 zug:[6,10,1209],
 zuw:[0,0,34], // est.
 zwd:[0,0,18], // est.
 zwo:[1,14,1827],
 zzu:[0,0,36], // est.
};
