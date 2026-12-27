import "./FirstPractice.css"
import { Effect, Layer, Schema } from "effect"
import { Command, Component, Head, UiSchema, UiHttpApi } from "effect/ui"
import { Html, HtmlCommand } from "effect/ui/html"
import { ChanceView } from "#components/ChanceView"
import { answer, nextProbe, rangeWords, settle, startRange } from "#domain/narrowing"
import { demoDeck } from "#readings/services/demoDeck"
import { AppRoute } from "#routes"

import { StatsApi } from "#domain/CalibrationStats"
import { StatsClient } from "#stats/services/StatsClient"
import { AsyncResult } from "effect/reactivity"

class Participation extends UiHttpApi.QueryService<Participation>()("intro/Participation", {
  api:StatsApi,client:StatsClient,group:"stats",endpoint:"participation",staleTime:"1 minute"
}) {}

const Tap = Schema.Struct({strong:Schema.Boolean, ms:Schema.Int, above:Schema.Boolean, threshold:Schema.Int})
const Model = Schema.Struct({
  page: Schema.Int, method: Schema.String, item:Schema.Int,
  lo:Schema.Int, hi:Schema.Int, taps:Schema.Array(Tap),
  started:Schema.Number, above:Schema.Boolean, waiting:Schema.Boolean
})
export const Intro = UiSchema.TaggedEnum({
  ClickedNext:{}, ClickedBack:{}, ChangedMethod:{method:Schema.String},
  ClickedReady:{}, PreparedPrompt:{item:Schema.Int,above:Schema.Boolean,at:Schema.Number},
  ChoseAnswer:{strong:Schema.Boolean,step:Schema.Int}, RecordedAnswer:{strong:Schema.Boolean,at:Schema.Number},
  ClickedRepeat:{}
})
export const Prepare = Command.make("intro/prepare",{},()=>Effect.sync(()=>{
  const bytes = crypto.getRandomValues(new Uint32Array(2))
  return Intro.PreparedPrompt({item:bytes[0]! % demoDeck.items.length,above:bytes[1]!%2===0,at:performance.now()})
}))
export const Stamp = Command.make("intro/stamp",{args:{strong:Schema.Boolean}},({strong})=>
  Effect.sync(()=>Intro.RecordedAnswer({strong,at:performance.now()})))
const title = Html.ref("intro.title","h1")
const focus = HtmlCommand.focus(title,()=>Component.noop)
const initial = () => ({page:0,method:"",item:-1,...startRange,taps:[],started:-1,above:false,waiting:false})
const copy = [
  ["What’s in the envelope?", "Try a blind reading using muscle testing or your sacral response. We’ll hide a made-up subject until you finish. No sign-in needed.", "Why hide it? If you know the subject, what you expect can influence how you respond. This demo uses sample material. In a blind session the server keeps the subject out of your browser until the reveal."],
  ["How do you test?", "Use a method you know. Just exploring? You can try the buttons without choosing a method.", "With an O-ring, notice whether your fingers hold or separate under the same gentle pull. With a sacral response, notice your immediate yes or no. Other examples include arm testing, body sway and finger slide. This is a way to explore what you notice."],
  ["Trust the first one.", "Decide what yes and no feel like for you. Tap Strong for yes or Weak for no. Your first tap counts. You can pause between statements.", "Each answer narrows a range on a scale from 0 to 1,000. We vary which way the statement is worded. Going Strong every time won’t necessarily give you a high number. This rehearsal shows elapsed time without a cutoff."],
  ["Try one envelope", "Same subject, new statement. Notice your first response.", "There’s no right answer here. Each statement asks about one boundary. We stop when the remaining range is within 10 points."],
  ["Your practice reading", "One reading can show you how the process works. It can’t tell us if people agree.", "David Hawkins published calibrations on this scale. We can compare with his numbers later. The question here is whether a pattern survives a comparison with guessing and shows up again with a separate group."],
  ["Where do we go from here?", "You can keep practicing without an account. To contribute, sign in and start a calibration session.", "The plan is to log every official reading and its Strong and Weak answers, with each line linked to the previous one by a fingerprint. This demo stays in this tab and contributes nothing to the log."]
] as const
export const Guide = Html.component({name:"FirstPractice",model:Model,message:Intro,
  queries:{ counts:{query:Participation,args:()=>({})} }
}).make({
  init:initial,
  head:()=>[Head.title("Try a blind reading")],
  update:($,msg)=>{
    const m=$.model
    const go=(page:number)=>$.evolve({page}).run(focus)
    return Intro.match(msg,{
      ClickedNext:()=>m.page<3||m.page===4?go(m.page+1):m,
      ClickedBack:()=>m.page>0&&m.page<3?go(m.page-1):m,
      ChangedMethod:({method})=>m.page===1?$.evolve({method:method.slice(0,60)}):m,
      ClickedReady:()=>m.page===3&&m.started<0&&!m.waiting?$.evolve({waiting:true}).run(Prepare.make()):m,
      PreparedPrompt:({at,item,above})=>m.page===3&&m.waiting&&m.started<0?
        $.evolve({item:m.item<0?item:m.item,started:at,waiting:false,above}):m,
      ChoseAnswer:({strong,step})=>m.page===3&&step===m.taps.length&&m.started>=0&&!m.waiting?
        $.evolve({waiting:true}).run(Stamp.make({strong})):m,
      RecordedAnswer:({strong,at})=>{
        if(!m.waiting||m.started<0||m.page!==3)return m
        const threshold=nextProbe({range:m,precision:10,answered:m.taps.length})
        if(threshold===null)return m
        const step={above:m.above,threshold}
        const range=answer({lo:m.lo,hi:m.hi},step,strong)
        const taps=[...m.taps,{...step,strong,ms:Math.max(0,Math.round(at-m.started))}]
        const done=nextProbe({range,precision:10,answered:taps.length})===null
        return $.evolve({...settle(range),taps,waiting:false,started:-1,page:done?4:3}).run(focus)
      },
      ClickedRepeat:()=>m.page>=4?$.set({...initial(),page:1,method:m.method}).run(focus):m
    })
  },
  view:(h,m)=>{
    const [heading,body,detail]=copy[m.page]!
    const counts=h.queries.counts
    const active=m.started>=0
    const last=m.taps.at(-1)
    const step=m.taps.length
    const below=m.hi<200?1:0
    return h.section.class("first").children(
      h.div.class("first-top").children(h.a.attr("href","/").children("Simply Curious"),h.a.attr("href",AppRoute.Practice.href()).children("Exit guide ×")),
      h.div.class("first-inner").children(
        h.p.class("eyebrow").children("Practice  ·  "+(m.page+1)+" of "+copy.length),
        h.div.class("first-track").children(h.span.attr("style","width:"+100*(m.page+1)/copy.length+"%").children()),
        h.h1.ref(title).attr("tabindex","-1").children(heading),
        h.p.class("lede").children(body),
        (m.page===0||m.page===5)&&h.div.class("first-goal").children(
          h.strong("Our goal is 300 testers"),
          h.p("Eight items each, in two rounds, would give us about 100 readings per item per round across 24 items."),
          AsyncResult.isSuccess(counts) ? h.div.children(
            h.p.class("fine").children(counts.value.signups+" accounts · "+counts.value.testers+" testers with released non-member readings to date"),
            h.p.class("fine").children("These are separate totals. The batch count is still open. Practice doesn’t count.")
          ) : h.p.class("fine").children("Community count unavailable. Practice readings don’t count.")
        ),
        m.page===1&&h.div.children(
          h.label.attr("for","method").children("Your method for this demo (optional)"),
          h.input.id("method").attrs({maxlength:"60",placeholder:"e.g. O-ring or sacral response",autocomplete:"off"}).value(m.method).on("input",({value})=>Intro.ChangedMethod({method:value})),
          h.p.class("fine").children("Only used here. It won’t change your profile.")
        ),
        m.page===3&&h.div.class("first-test").children(
          h.p.attr("role","status").children("Statement "+(step+1)+(active?" · Answer now":" · When you’re ready")),
          h.div.class(active?"first-envelope ready":"first-envelope").attr("aria-hidden","true").children(h.span("✧")),
          active?h.div.class("first-answers").children(
            [true,false].map(strong=>h.button.key(String(strong)).class(strong?"button yes":"button no").attr("disabled",m.waiting?"":undefined)
              .on("click",Intro.ChoseAnswer({strong,step})).children(strong?"Strong":"Weak"))
          ):h.div.children(
            last&&h.p.class("fine").children((last.strong?"Strong":"Weak")+" recorded · "+(last.ms/1000).toFixed(2)+" seconds"),
            h.button.class("button").attr("disabled",m.waiting?"":undefined).on("click",Intro.ClickedReady()).children(step?"Next statement":"I’m ready")
          )
        ),
        m.page===4&&h.div.children(
          h.h2(demoDeck.items[m.item]!+" · "+rangeWords(m)),
          h.p((m.method.trim()||"Method unspecified")+" · "+step+" answers · Demo only"),
          ChanceView(h,{total:1,threshold:200,below,above:1-below},{precision:10,total:1,bins:[{lo:m.lo,hi:m.hi,count:1}]}),
          h.details.children(h.summary("Review my answers"),h.ol.children(m.taps.map((t,i)=>h.li.key(String(i)).children((t.strong?"Strong":"Weak")+" · "+t.ms+" ms"))))
        ),
        !active&&h.details.key("more"+m.page).children(h.summary("Tell me more"),h.p(detail)),
        h.div.class("first-links").children(
          m.page>0&&m.page<3&&h.button.class("link-button").on("click",Intro.ClickedBack()).children("Back"),
          (m.page<3||m.page===4)&&h.button.class("button").on("click",Intro.ClickedNext()).children(m.page===0?"Try it":m.page===2?"Open practice":m.page===4?"What’s next?":"Next"),
          m.page===5&&h.a.class("button").attr("href",AppRoute.Sessions.href()).children("Continue to calibration"),
          m.page===5&&h.a.class("button secondary").attr("href",AppRoute.Practice.href()).children("Practice on my own"),
          m.page>=4&&h.button.class("link-button").on("click",Intro.ClickedRepeat()).children("Repeat the guide")
        )
      )
    )
  }
})

export const FirstPractice = Guide.pipe(Component.provide(Participation.layer.pipe(Layer.provide(StatsClient.layer))))
