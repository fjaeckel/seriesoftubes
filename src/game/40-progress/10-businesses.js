/* ================= BUSINESSES ================= */
const BIZ_T={
 dia:{l:tr('common.enterprise_dia'),opts:[1,2,5,10],rate:600},
 game:{l:tr('common.game_servers'),gaming:true,opts:[5,10,20,40],rate:120},
 host:{l:tr('common.hosting'),opts:[10,20,40,80],rate:60},
 isp:{l:tr('businesses.downstream_isp_buys_transit'),opts:[100,200,400,800],rate:15,lv:2},
 l2vpn:{l:tr('common.l2vpn_circuit'),opts:[1,10,40,100],rate:0,l2:true,km:1,lv:1},
 fabip:{l:tr('businesses.customer_on_a_fabric_transit_over'),opts:[1,5,10,25],rate:110,nni:true,lv:2},
 fabl2:{l:tr('businesses.fabric_circuit_to_one_of_your'),opts:[1,5,10],rate:0,l2:true,nni:true,km:0.8,lv:2},
 stream:{l:tr('common.streaming_startup'),opts:[50,100,200],rate:80,lv:2},
 edu:{l:tr('common.university_network'),opts:[20,50,100],rate:90,lv:2},
 gpu:{l:tr('businesses.ai_gpu_data_center'),opts:[400,800,1600,3200],rate:70,lv:3,names:['Neural Noodles AI','GPUs R Us','Hallucination Labs','Transformers & Sons','Token Burners Inc.','Very Large Language Co.','Prompt Engineering Ltd','DeepThought Farms','Parameter Pastures','Gradient Descent Diner','Attention Is All We Need LLC','Overfit Analytics']},
 onramp:{l:tr('businesses.cloud_on_ramp'),opts:[100,200,400],rate:0,l2:true,km:0.7,lv:3,names:["Amazin' Web Services on-ramp","Microsnoft Azzure on-ramp",'Goggle Cloud on-ramp','AliBubble Cloud on-ramp','Miracle Cloud on-ramp']},
 ai:{l:tr('businesses.ai_training_interconnect'),opts:[800,1600,3200,6400,12800],rate:0,l2:true,div:true,km:0.9,lv:4,names:['Skynot Compute','Galaxy Brain Training Run','Megawatt Minds','The Big Model Co.','Infinite Context Corp','Sentient Spreadsheet Inc.']},
 hyper:{l:tr('common.hyperscaler_dci'),opts:[1600,3200,6400,12800,25600],rate:0,l2:true,div:true,km:0.5,lv:4,names:["Amazin' Web Services DCI","Microsnoft Azzure DCI",'Goggle Cloud DCI','Faceplant Infra DCI','AliBubble Cloud DCI']},
 hft:{l:tr('businesses.high_frequency_trading_link'),opts:[1,5,10],rate:0,l2:true,lat:true,km:6,lv:2,names:['Flash Boys Capital','Nanosecond Nancy Trading','Speed of Light Securities','Arbitrage & Sons','Front-Run Fund','Microwave Tower Capital','Tick-Tock Quant','Low Latency Larry LLC']},
 bulk:{l:tr('businesses.bulk_backup_transfer_latency_does'),opts:[100,200,400],rate:0,l2:true,scenic:true,km:0.1,lv:2,names:['Glacier Slow Storage','Tape Backup Tortoise','Scenic Route Archives','Cold Storage Cold Cuts','Sloth Sync','Eventually Consistent Inc.','Snail Mail Data Co.']},
 event:{l:tr('common.event_network'),opts:[100,200,400,800,1600,3200],rate:0,event:true,lv:2,names:['Carnaval Parade','Diwali Streaming Night','The Big Football Final','NANOG 99','APRICOT 2027','DENOG 18','UKNOF 56','RIPE 94','DKNOG 16','Burning Router Festival','Euro-Pop Song Contest','Formula Ping Grand Prix','The Big Game','Olympic Pings','A Pop Megastar Stadium Tour','LAN Party of the Century','The Keynote (One More Thing)','Gamer-Con Expo','Oktoberfest Livestream']},
 sdwan:{l:tr('businesses.sd_wan_for_a_chain'),opts:[1,2,5,10],rate:0,l2:true,sdwan:true,km:0,lv:2,names:['Kebab Kingdom','Pretzel Palace','Burger Router Inc.','Café Latte-ncy','Hardware Hut Stores','Pharma-See Pharmacies','Bank of Tiny Branches','Supermarket Superhighway','Fitness Pings Gyms','Hotel Hops Group','Doughnut Data Diners']},
 wwave:{l:tr('common.wholesale_wave'),opts:[1],rate:0,fiber:true,lv:2,names:['Zay-No Fiber','Loomin’ Technologies','Clown Castle Fiber','EXAggerated Infrastructure','A Hyperscaler Who Shall Not Be Named','Megapork','youNetworks']},
 // A managed wave (the capacity market): carved out of capacity you lit; b.g is its size (100 or 400G), b.slots how many.
 mwave:{l:tr('market.managed_wave'),opts:[1],rate:0,fiber:true,lv:2,names:['Lambda Lambda Lambda','Coherent Thoughts Inc.','Photon Express','Transponder Tribe','Sea Change Networks','Spectrum Spectacle','Wavelength Wanderers','Muxed Signals Ltd.']},
 dfpair:{l:tr('businesses.dark_fiber_pair_lease'),opts:[1],rate:0,fiber:true,lv:3,names:['A Hyperscaler Who Shall Not Be Named','Goggle Fiber Division','Faceplant Infra','Amazin’ Backbone Team','A Very Secretive Trading Firm']},
 scrub:{l:tr('businesses.ddos_protection_dia'),opts:[1,5,10,20],rate:900},
 aiwan:{l:tr('businesses.ai_wan_between_two_ai_factories'),opts:[6400,12800,25600],rate:0,l2:true,div:true,mega:true,km:0.45,lv:4,names:['Fairweather AI WAN','Planet-Scale Superfactory Link','Two Brains One Model Inc.','Distributed Godlike Compute','The Gigawatt Handshake']},
 mtrain:{l:tr('businesses.multi_site_training_run'),opts:[1600,3200,6400,12800],rate:0,l2:true,sdwan:true,mega:true,lv:4,names:['Gem-in-Eye Ultra Training Run','Frontier Model 9000','The Very Big Model','Checkpoint-Free Training Co.','Model Too Big For One Building']},
 ingest:{l:tr('businesses.dataset_ingest_elephant_flow'),opts:[1600,3200,6400],rate:0,event:true,mega:true,lv:3,names:['Scrape-the-Whole-Web Ingest','Checkpoint Sync Storm','Video Dataset Firehose','Every Book Ever (allegedly licensed)','Synthetic Data Tsunami']},
 pairs:{l:tr('businesses.hundreds_of_fiber_pairs'),opts:[1],rate:0,fiber:true,mega:true,lv:4,names:['A Hyperscaler Who Shall Not Be Named','Planet-Scale AI WAN Team','The Fiber-Hungry Giant','Project Very Long Glass']},
 esport:{l:tr('businesses.esports_world_final'),opts:[400,800,1600,3200],rate:0,event:true,lv:5,names:['League of Lag Finals','Counter-Ping Major','Fortnightly World Cup','Dota Two Many Viewers','Rocket Leak Championship','Street Frighter Evo']},
 sov:{l:tr('businesses.sovereign_cloud_region'),opts:[400,800,1600],rate:0,l2:true,div:true,km:0.6,lv:6,names:['Gaia-Ex Sovereign Cloud','Bundeswolke (Very Secure)','Le Cloud Souverain','Datenschutz Deluxe','Your Data Stays Here, Probably','A Cloud With a Flag on It','Data Residency Is a State of Mind']},
 // Strict latency contracts (#137): a carrier or market-data network buys big capacity on one route with a latency SLA,
 // the premium paid for the guaranteed milliseconds (km), credits paid for every day over it (38-latency-contracts.js),
 // and never more than max: one customer cannot carry a whole level.
 lowlat:{l:tr('businesses.low_latency_wholesale_route'),opts:[1600,3200],max:3200,rate:0,l2:true,lat:true,sla:true,km:2,lv:7,names:['Great Circle Clearing House','Straight Line Settlements','Millisecond Markets Exchange','Photon Arbitrage Partners','Shortest Path Securities','Tick Feed Torrent Co.','Matching Engine Mirror Ltd','Speed-of-Glass Replication','Order Book Express','Consolidated Tape Worm']},
 cgame:{l:tr('businesses.cloud_gaming_platform'),gaming:true,opts:[800,1600,3200],rate:45,lv:8,names:['Stadia-ium (Back Again)','GeForce Later','Ping Station Now','Luna-tick Gaming','Shadow of a Doubt Cloud PC','Input Lag Arcade','Bufferbloat Bros. Streaming']},
 metav:{l:tr('common.metaverse_platform'),opts:[1600,3200,6400],rate:35,lv:9,names:['Meh-taverse','Second Second Life','Horizon Worlds Apart','The Oasis (Ready Player Done)','Legs Finally Shipped Inc.','Decentra-landlocked']},
 agi:{l:tr('businesses.agi_lab_allegedly'),opts:[12800,25600],rate:0,l2:true,div:true,mega:true,km:0.4,lv:11,names:['Almost General Intelligence Inc.','Superintelligence Pending','The Lab That Said Two More Years','Paperclip Maximizer Labs','Deep Thought Two','Benevolent Overlord Research']},
 mars:{l:tr('businesses.mars_mission_ground_station'),opts:[100,200,400],rate:0,l2:true,lat:true,km:4,lv:13,names:['Red Planet Relay','Ares Ground Segment','Olympus Mons Uplink','Mars or Bust Mission Control','Interplanetary Ping Society','Light-Minute Logistics','RFC 1149 Avian Carriers (Mars Division)']},
 // Levels 14 and 15 (60-features/99-quality-levels.js): an emergency network stays while no busy metro takes another city down
 // with it; a live orchestra across continents holds you to QL_LAT of the fastest path there is.
 emerg:{l:tr('quality.biz_emerg'),opts:[200,400,800],rate:150,must:'metros',lv:14,names:['Nine-One-Fun Dispatch','One One Two Many Calls','Triple Zero Downtime','Hold the Line Emergency','Dial-a-Rescue','Siren Song Networks','Blue Light Special','Please State Your Latency']},
 orch:{l:tr('quality.biz_orch'),opts:[800,1600],max:1600,rate:0,l2:true,lat:true,sla:true,strict:true,km:1.5,lv:15,names:['Lag-io Philharmonic','Bach to Bach Circuits','The Jitter Quartet','Beethoven’s Ninth Hop','Orchestra of the Seven Layers','Synchronised Cellos Worldwide']},
 // Orbit terminals (35-pie-paths.js): no POP of theirs, landed on a pie dish. Priced per Gbps of busy-hour capacity, which a
 // satellite operator oversubscribes two hundredfold (two hundred homes at $100 a month share one Gbps). The prices set
 // the payback of a full crust (rule O7: never under 5 years, 6 to 10 for a strong network).
 // share: the most of the sky's market (pieMarket()) that kind may hold; there are only so many airlines.
 pizza:{l:tr('businesses.pizza_homes_and_boats_on_orbit'),opts:[50,100,200,400],rate:25000,orbit:true,lv:1,names:['Deep Dish Rural Broadband','Crust Mile Connect','Topping Off Telecom','Extra Cheese Islands Net','Slice of Life Homesteads','Calzone Ranch Wi-Fi','Thin Crust Tundra Net','Margherita Marina Moorings','Anchovy Atoll Online','Stuffed Crust Station Hands']},
 flywifi:{l:tr('businesses.flywifi_airline_wi_fi'),opts:[20,50,100,200],rate:36000,orbit:true,las:true,share:0.2,lv:1,names:['Jet Lag Wi-Fi','Wi-Fly Away','Seatback Streaming Co.','Tray Table Upright Telecom','Cabin Pressure Networks','Mile High Megabits','Overhead Bin Broadband','Turbulence Tolerant Transit']},
 boat:{l:tr('businesses.cruise_ship_connectivity'),opts:[100,200,400,800],rate:27500,orbit:true,lv:1,names:['Buffet Overboard Cruises','The Love Bandwidth','Poop Deck Packets','Midnight Buffet Mbps','Shuffleboard Shipping Lines','All-You-Can-Stream Cruises','Iceberg Ahead Voyages']},
 marsorb:{l:tr('businesses.mars_mission_over_your_pies'),opts:[50,100,200],rate:44000,orbit:true,las:true,share:0.05,lv:13,names:['Red Planet Relay (Orbital)','Olympus Mons Uplink (Orbital)','Light-Minute Logistics (Orbital)','Interplanetary Ping Society (Orbital)','Rover Over Pies']},
 provedor:{l:tr('businesses.provedor_small_regional_isp'),opts:[5,10,20,40],rate:20,br:true,names:['Provedor Capivara Net','Fibra do Sertão','Rapidinho Telecom','Net Jabuticaba','Caipirinha Online','Wi-Fi do Zé','Pão de Queijo Fibra','Açaí Net','Tucano Telecom','Forró Fibra','Saci Net','Brigadeiro Banda Larga','Mandioca Online','Churrasco Connect']},
};
// Real economics: transit costs more, so whoever buys traffic by the Gbps from you pays more for it, resold transit most.
const ECO_RATE={cgame:80,edu:120,game:150,gpu:100,host:90,isp:100,metav:70,provedor:120,stream:110};
for(const k in ECO_RATE){const r=BIZ_T[k].rate;Object.defineProperty(BIZ_T[k],'rate',{get:()=>realEco()?ECO_RATE[k]:r,enumerable:true});}
const LEVELS=[
 {n:tr('common.local_isp'),q:tr('businesses.your_network_diagram_is_a_photo'),req:tr('common.start_here'),unlock:tr('businesses.enterprises_game_servers_hosting')},
 {n:tr('common.regional_player'),q:tr('businesses.you_now_have_a_change_freeze'),req:tr('businesses.ip_peak_200_gbps_and_3_pops'),unlock:tr('businesses.downstream_isps_streaming_startups')},
 {n:tr('common.serious_backbone'),q:tr('businesses.it_s_not_dns_there_s'),req:tr('businesses.ip_peak_1_tbps_and_6_pops'),unlock:tr('businesses.ai_gpu_data_centers_and_cloud')},
 {n:tr('common.big_league'),q:tr('businesses.your_mtu_is_9000_on_every'),req:tr('businesses.ip_peak_3_tbps_10_pops_3'),unlock:tr('businesses.ai_training_interconnects_and')},
 {n:tr('common.continental_carrier'),q:tr('businesses.your_noc_has_a_chat_channel'),req:tr('businesses.ip_peak_6_tbps_15_pops_4'),era:1.15,unlock:tr('businesses.esports_world_finals_and_the_4k')},
 {n:tr('common.transcontinental'),q:tr('businesses.you_joined_the_outages_mailing_list'),req:tr('businesses.ip_peak_9_tbps_and_20_pops'),unlock:tr('businesses.sovereign_cloud_regions_and_a_free')},
 {n:tr('common.global_backbone'),q:tr('businesses.your_asn_now_shows_up_in'),req:tr('businesses.ip_peak_12_tbps_25_pops_5'),unlock:tr('businesses.low_latency_routes_and_a_free_pni')},
 {n:tr('common.packet_empire'),q:tr('businesses.your_maintenance_window_is_2_a'),req:tr('businesses.ip_peak_16_tbps_and_32_pops'),era:1.15,unlock:tr('businesses.cloud_gaming_platforms_and_the_cloud')},
 {n:tr('businesses.six_continent_carrier'),q:tr('businesses.somewhere_on_every_continent_a'),req:tr('businesses.ip_peak_21_tbps_40_pops_6'),unlock:tr('businesses.metaverse_platforms_it_finally_took')},
 {n:tr('businesses.backbone_of_backbones'),q:tr('businesses.your_routing_table_needs_its_own'),req:tr('businesses.ip_peak_26_tbps_and_50_pops'),era:1.2,unlock:tr('businesses.the_vr_era_eyeballs_want_20')},
 {n:tr('businesses.internet_weather_system'),q:tr('businesses.when_your_bgp_sneezes_a_small'),req:tr('businesses.ip_peak_33_tbps_and_60_pops'),unlock:tr('businesses.agi_labs_allegedly_wanting_ai_wans')},
 {n:tr('businesses.too_big_to_route'),q:tr('businesses.your_last_fat_fingered_route_leak'),req:tr('businesses.ip_peak_40_tbps_and_70_pops'),era:1.25,unlock:tr('businesses.the_ai_agent_era_eyeballs_want')},
 {n:tr('common.the_internet'),q:tr('businesses.people_phone_you_to_ask_if'),req:tr('businesses.ip_peak_50_tbps_and_80_pops'),unlock:tr('businesses.mars_mission_ground_stations_gear')},
 // How good, not how big (60-features/99-quality-levels.js).
 {n:tr('quality.lv14'),q:tr('quality.lv14_q'),req:tr('quality.lv14_req'),unlock:tr('quality.lv14_unlock')},
 {n:tr('quality.lv15'),q:tr('quality.lv15_q'),req:tr('quality.lv15_req'),unlock:tr('quality.lv15_unlock')},
 {n:tr('quality.lv16'),q:tr('quality.lv16_q'),req:tr('quality.lv16_req'),unlock:tr('quality.lv16_unlock')},
 // Under fire, lean and green, planet scale (60-features/99-quality-trials.js).
 {n:tr('trials.lv17'),q:tr('trials.lv17_q'),req:tr('trials.lv17_req'),unlock:tr('trials.lv17_unlock')},
 {n:tr('trials.lv18'),q:tr('trials.lv18_q'),req:tr('trials.lv18_req'),unlock:tr('trials.lv18_unlock')},
 {n:tr('trials.lv19'),q:tr('trials.lv19_q'),req:tr('trials.lv19_req'),unlock:tr('trials.lv19_unlock')},
 {n:tr('trials.lv20'),q:tr('trials.lv20_q'),req:tr('trials.lv20_req'),unlock:tr('trials.lv20_unlock')},
 {n:tr('trials.lv21'),q:tr('trials.lv21_q'),req:tr('trials.lv21_req'),unlock:tr('trials.lv21_unlock')},
 {n:tr('trials.lv22'),q:tr('trials.lv22_q'),req:tr('trials.lv22_req'),unlock:tr('trials.lv22_unlock')},
 {n:tr('trials.lv23'),q:tr('trials.lv23_q'),req:tr('trials.lv23_req'),unlock:tr('trials.lv23_unlock')},
 {n:tr('trials.lv24'),q:tr('trials.lv24_q'),req:tr('trials.lv24_req'),unlock:tr('trials.lv24_unlock')},
 {n:tr('trials.lv25'),q:tr('trials.lv25_q'),req:tr('trials.lv25_req'),unlock:tr('trials.lv25_unlock')},
 {n:tr('trials.lv26'),q:tr('trials.lv26_q'),req:tr('trials.lv26_req'),unlock:tr('trials.lv26_unlock')},
 {n:tr('trials.lv27'),q:tr('trials.lv27_q'),req:tr('trials.lv27_req'),unlock:tr('trials.lv27_unlock')},
 {n:tr('trials.lv28'),q:tr('trials.lv28_q'),req:tr('trials.lv28_req'),unlock:tr('trials.lv28_unlock')},
 {n:tr('trials.lv29'),q:tr('trials.lv29_q'),req:tr('trials.lv29_req'),unlock:tr('trials.lv29_unlock')},
 {n:tr('trials.lv30'),q:tr('trials.lv30_q'),req:tr('trials.lv30_req'),unlock:tr('trials.lv30_unlock')},
 {n:tr('trials.lv31'),q:tr('trials.lv31_q'),req:tr('trials.lv31_req'),unlock:tr('trials.lv31_unlock')},
 {n:tr('trials.lv32'),q:tr('trials.lv32_q'),req:tr('trials.lv32_req'),unlock:tr('trials.lv32_unlock')},
];
// What each level asks for (peak Gbps, POPs, continents). Continents carry over to the levels above.
const LV_REQ=[null,{pk:200,pops:3},{pk:1000,pops:6},{pk:3000,pops:10,reg:3},{pk:6000,pops:15,reg:4},{pk:9000,pops:20},{pk:12000,pops:25,reg:5},{pk:16000,pops:32},{pk:21000,pops:40,reg:6},{pk:26000,pops:50},{pk:33000,pops:60},{pk:40000,pops:70},{pk:50000,pops:80},{pk:50000,pops:80,ql:'metro'},{pk:50000,pops:80,ql:'lat'},{pk:50000,pops:80,ql:'year'},{pk:50000,pops:80,ql:'flood'},{pk:50000,pops:80,ql:'sea'},{pk:50000,pops:80,ql:'land'},{pk:50000,pops:80,ql:'drill'},{pk:50000,pops:80,ql:'two'},{pk:50000,pops:80,ql:'tidy'},{pk:50000,pops:80,ql:'watts'},{pk:50000,pops:80,ql:'port'},{pk:50000,pops:80,ql:'cache'},{pk:50000,pops:80,ql:'lean'},{pk:50000,pops:80,ql:'mesh'},{pk:50000,pops:80,ql:'reach'},{pk:50000,pops:80,ql:'cable'},{pk:50000,pops:80,ql:'dsn'},{pk:50000,pops:80,ql:'tz'},{pk:50000,pops:80,ql:'last'}];
const lvReg=i=>Math.max(0,...LV_REQ.slice(1,i+1).map(q=>q.reg||0));
// Open gates (sandbox, puzzles): every level's unlocks are there from the start.
const lvl=()=>S&&S.rules&&S.rules.gates==='open'?LEVELS.length:(S&&S.lvl)||1;
// Lower-case just the first word for mid-sentence use, so names like Tel-Mess or AGI keep their capitals.
const lc1=t=>/^[A-Z][a-z]/.test(t)?t[0].toLowerCase()+t.slice(1):t;
// A peak within half a gigabit of the mark counts: a network capped exactly at it (origins of 6 Tbps for a 6 Tbps level)
// peaks a hair below it, and the card would read 6.00 / 6.00 Tbps and never move.
const LV_EPS=0.5;
function custLevel(){const pops=lvPlaces(),pk=S.stats.peak+LV_EPS,rc=lvRegions(),ai=lvAi()+LV_EPS;let lv=1;for(let i=1;i<LV_REQ.length;i++){const q=lvNeed(i);if(pk>=q.pk&&pops>=q.pops&&rc>=q.reg&&!(q.ai>ai)&&(lvX()||qlOk(i)))lv=i+1;else break;}return lv;}
// Traffic eras: some levels bring a new reason to watch more video, and every city's eyeballs grow toward more.
const eraMul=()=>LEVELS.slice(0,lvl()).reduce((a,L)=>a*(L.era||1),1);
const eyeP=c=>CITY[c].P*eraMul();
// Network operators' meetings only meet where they really do; any other event name goes anywhere. APRICOT is Asia
// Pacific with Oceania, but not mainland China or Hong Kong, nor the Middle East, Central Asia and Russia (RIPE's).
const RIPE_AS=['AE','AM','AZ','BH','GE','IL','IQ','IR','JO','KG','KW','KZ','LB','OM','QA','RU','SA','SY','TJ','TM','TR','UZ','YE'];
const NOG_AT={NANOG:C=>C.cc==='US',APRICOT:C=>(C.reg==='AS'||C.reg==='OC')&&!['CN','HK','KP','US'].includes(C.cc)&&!RIPE_AS.includes(C.cc),
  DENOG:C=>C.cc==='DE',UKNOF:C=>C.cc==='GB',RIPE:C=>C.reg==='EU'||C.reg==='AF'||RIPE_AS.includes(C.cc),DKNOG:C=>C.id==='cph'};
const nogOk=(name,c)=>{const f=NOG_AT[name.split(' ')[0]];return !f||f(CITY[c]);};
// New broadband starts small, but never above what the town can grow to (St Helena has 4,500 people).
const bbStart=c=>Math.min(eyeP(c),Math.max(8,CITY[c].P*0.03));
const BIZ_N=['Byte-Size Bakery','Hamster Wheel Power Co.','Llama Logistics','Cloud Nine Hosting','Rural Rabbit Broadband','Tiny Telco','Pixel Pirates Games','Moo-Moo Dairy Corp','Snack Overflow','Git Happens Ltd','Kernel Sanders Fried Code','Lag-Free Llamas','404 Bistro','Ping Pong Sports','Null Pointer Pets','Buffer Bloat Boats','Packet Pizza','Latency Lattes','Ctrl-Alt-Deli','Sudo Sandwiches','Cache Me Outside','Hertz So Good Radio','Jitterbug Dance Hall','Bit Barn Hosting','Fiber Optimists','The Daily Ping','Squirrel Mesh Wireless','Spam & Eggs Diner','Router Rooter Plumbing','Kilobyte Kebab','Gigglebit Studios','Uptime Funk Records','Ohm Sweet Ohm','Dial-Up Nostalgia Club','Two-Factor Tacos'];

