import { HtmlCommand } from "effect/ui/html"
import { assert, it } from "@effect/vitest"
import { Effect } from "effect"
import { Story } from "effect/ui/testing"
import { Guide, Intro, Prepare, Stamp } from "./FirstPractice.ts"
it.effect("holds the first answer, records elapsed time and never reopens an answered step",()=>Effect.gen(function*(){
  const s=yield* Story.make(Guide,{})
  s.loaded("counts",{signups:5,testers:1}).send(Intro.ClickedNext()).resolve(HtmlCommand.Focus,{found:true}).send(Intro.ChangedMethod({method:"body sway"})).send(Intro.ClickedNext()).resolve(HtmlCommand.Focus,{found:true}).send(Intro.ClickedNext()).resolve(HtmlCommand.Focus,{found:true})
  for(let i=0;i<10&&s.model.page===3;i++){
    s.send(Intro.ClickedReady()).resolve(Prepare,Intro.PreparedPrompt({item:2,at:100,above:true}))
    s.send(Intro.ChoseAnswer({step:i,strong:true})).keepPending(Stamp).send(Intro.ChoseAnswer({step:i,strong:false}))
    s.resolve(Stamp,Intro.RecordedAnswer({strong:true,at:321})).resolve(HtmlCommand.Focus,{found:true}).send(Intro.RecordedAnswer({strong:false,at:425}))
    assert.strictEqual(s.model.taps.length,i+1)
    assert.strictEqual(s.model.taps[i]!.ms,221)
    assert.isTrue(s.model.taps[i]!.strong)
  }
  s.send(Intro.ClickedBack())
  assert.strictEqual(s.model.page,4)
  assert.strictEqual(s.model.method,"body sway")
  assert.strictEqual(s.model.hi,1000)
  s.send(Intro.ClickedRepeat()).resolve(HtmlCommand.Focus,{found:true})
  assert.strictEqual(s.model.taps.length,0)
}))
