/* The Money tab (#372): the month's P&L line by line, straight from what computeMoney() adds up (R.rev, R.cost), so
   the lines always sum to the HUD's and the bank's numbers. Built only while the tab is open. */
const moneyRevName=k=>({eyeballs:tr('common.eyeballs'),business:tr('common.business_customers'),ix:tr('money.rev_ix'),grant:tr('money.rev_grant'),gov:tr('pie_gov.rdf'),orbit:tr('pie.earned'),fed:tr('fedplay.cost_row')}[k]||k);
const moneyCostName=k=>({pops:tr('dashboard.pops_and_routers'),links:tr('dashboard.waves_and_fiber'),transit:tr('common.transit'),ix:tr('common.ix_ports'),pni:tr('common.pnis'),caches:tr('common.cache_power'),nni:tr('common.fabric_ports'),optical:tr('dashboard.amp_huts_and_spares'),loans:tr('common.loan_repayments'),revshare:tr('dashboard.investor_revenue_share'),extras:tr('dashboard.licenses_and_scrubbing'),wholesale:tr('dashboard.nearly_broadband_network_wholesale'),levy:tr('dashboard.regional_broadband_levy'),pie:tr('pie.costs_row'),cloud:tr('hyper.cost_row'),train:tr('hyper_traffic.cost_row'),fed:tr('fedplay.cost_row')}[k]||k);
// [key, $/mo] for every line worth a row (a line a mode never uses stays at 0 and is left out), largest first.
function moneyLines(){const keep=o=>o.filter(([,v])=>Math.abs(v)>=0.01).sort((a,b)=>b[1]-a[1]);
  return {rev:keep(REV_KEYS.map(k=>[k,R.rev[k]||0])),cost:keep(Object.entries(R.cost))};}
function moneyTab(){const {rev,cost}=moneyLines(),net=R.revMo-R.costMo,H=S.hist||[],ago=H.length>30?H[H.length-31]:null;
  const tile=(l,v,sub,col)=>`<div class="tile"><div class="lbl">${l}</div><div class="val"${col?` style="color:${col}"`:''}>${v}</div>${sub?`<div class="sub">${sub}</div>`:''}</div>`;
  const sgn=v=>(v>=0?'+':'')+fmt$(v),was=(v,a)=>ago?tr('money.change_vs_30_days_ago',{d:sgn(v-a)}):'';
  const list=(rows,tot,name,cls)=>rows.length?rows.map(([k,v])=>{const sh=tot>0?clamp(v/tot,0,1):0;
    return `<div class="mrow"><span class="mn">${name(k)}</span><b>${tr('common.price_mo',{price:fmt$(v)})}</b><small>${pct(sh)}</small><div class="bar${cls}"><i style="width:${(sh*100).toFixed(1)}%"></i></div></div>`;}).join(''):`<p class="empty">${tr('money.none')}</p>`;
  return `<div class="dgrid">${tile(tr('dashboard.monthly_p_l'),sgn(net),was(net,ago&&ago.rev-ago.cost),net>=0?'var(--eye)':'var(--bad)')}${tile(tr('common.revenue'),tr('common.price_mo',{price:fmt$(R.revMo)}),was(R.revMo,ago&&ago.rev))}${tile(tr('common.costs'),tr('common.price_mo',{price:fmt$(R.costMo)}),was(R.costMo,ago&&ago.cost))}</div>
  <div class="dcols mcols"><div class="panel2"><h3>${tr('money.where_it_comes_from')}</h3>${list(rev,R.revMo,moneyRevName,'')}</div><div class="panel2"><h3>${tr('dashboard.where_the_money_goes')}</h3>${list(cost,R.costMo,moneyCostName,' bad')}</div></div>`;}
