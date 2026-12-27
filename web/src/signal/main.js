import {band} from '../domain/chanceBand.ts'
import {Effect,Layer,Schema} from 'effect'
import {UiSchema} from 'effect/ui'
import {Html,BrowserHost} from 'effect/ui/html'
const Msg=UiSchema.TaggedEnum({SelectedSize:{n:Schema.Number},ChangedMode:{signal:Schema.Boolean},Repeated:{}})
import {sample,expected} from './model.mjs'
const App=Html.component({name:'Histogram',model:Schema.Struct({n:Schema.Number,seed:Schema.Number,signal:Schema.Boolean}),message:Msg}).make({
 init:()=>({n:1000,signal:false,seed:74}),
 update:{SelectedSize:($,{n})=>$.evolve({n}),ChangedMode:($,{signal})=>$.evolve({signal}),Repeated:$=>$.evolve({seed:$.model.seed+1})},
 view:(h,m)=>{
 const bins=sample(m),max=Math.max(...bins), bands=expected.map(p=>band(m.n,p)), top=Math.ceil(Math.max(max,...bands.map(b=>b[1]),m.n*.09)/5)*5
 const button=(label,active,msg)=>h.button.attr('aria-pressed',String(active)).on('click',msg).children(label)
 return h.div.children(
 h.small('SIMULATED READINGS'),h.div.class('modes').children(button('Hidden pattern',m.signal,Msg.ChangedMode({signal:true})),button('Chance alone',!m.signal,Msg.ChangedMode({signal:false}))),
 h.div.class('plot').attr('role','img').attr('aria-label',m.n+' readings in bins of 25. Highest count '+max+' at '+(bins.indexOf(max)*25+1)+' to '+(bins.indexOf(max)+1)*25+'.').children(
 h.span.class('top').children(String(top)),h.span.class('zero').children('0'),
 bins.map((v,i)=>h.div.key(String(i)).class('bar').attrs({title:(i*25+1)+'–'+(i+1)*25+' · '+v,style:'height:'+100*v/top+'%'}).children()),
 bands.map(([a,b],i)=>h.div.key('band'+i).class('zone').attr('style','left:'+2.5*i+'%;bottom:'+100*a/top+'%;height:'+100*(b-a)/top+'%').children()),
 expected.map((p,i)=>h.div.key('e'+i).class('line').attr('style','left:'+2.5*i+'%;bottom:'+100*m.n*p/top+'%').children())),
 h.div.class('axis').children(['0','250','500','750','1000'].map(v=>h.span.key(v).children(v))),
 h.div.class('legend').children('Gold · readings     Blue · 90% chance range per bar'),
 m.n<100&&h.p('Not enough readings yet. Try a larger sample.'),
 h.div.class('sizes').children([50,200,1000,10000].map(n=>button(n.toLocaleString('en-US'),m.n===n,Msg.SelectedSize({n})))),
 h.div.class('note').attr('aria-live','polite').children(m.signal?'Each reading has a 12% chance of being replaced by a value near 612. Can you find the extra bump?':'Every answer is a coin flip. Notice how many readings land at the low end.'),
 h.div.class('result').attr('role','status').children('Run '+(m.seed-73)+' · '+bins.slice(23,26).reduce((a,b)=>a+b,0)+' readings from 576 to 650 · '+(m.n*expected.slice(23,26).reduce((a,b)=>a+b,0)).toFixed(1)+' expected by chance'),h.button.class('again').on('click',Msg.Repeated()).children('↻　Run again'))
 }})
BrowserHost.mount(App,{},document.getElementById('app')).pipe(Layer.launch,Effect.runFork)
