import { Html } from "effect/ui/html"
import { band, bucket, midpoint, probabilities } from "#domain/chanceBand"
import type { ResolutionStats, SplitStats } from "#domain/CalibrationStats"
import "./ChanceView.css"

export const ChanceView = <M>(h: Html.H<M>, split: SplitStats, resolution: ResolutionStats | null) => {
  const n = resolution?.total ?? split.total
  if (n === 0) return h.p.class("fine").children("Not enough readings yet. The chance band will appear with the first reading.")
  const counts = resolution ? Array<number>(20).fill(0) : [split.below,split.above]
  for (const bin of resolution?.bins ?? []) {
    const i = bucket(midpoint(bin))
    counts[i] = counts[i]! + bin.count
  }
  const limits = (resolution ? probabilities(resolution.precision) : [.5,.5]).map(p=>band(n,p))
  const max = Math.max(1,...counts,...limits.map(b=>b[1]))
  const label = (i:number) => resolution ? (i*50)+" to "+((i+1)*50) : i ? "200 and above" : "Below 200"
  const row = (i:number) => label(i)+" · "+counts[i]+" observed · "+limits[i]![0]+"–"+limits[i]![1]+" by chance"
  return h.div.class("guess").children(
    h.p.class("eyebrow").children("What would guessing look like?"),
    n < 100 && h.p("Not enough readings yet. We’re aiming for about 100 per item in each batch."),
    h.div.class("guess-plot").attr("role","img").attr("aria-label",counts.map((_,i)=>row(i)).join(". ")).children(
      counts.map((v,i)=>{
        const [a,b]=limits[i]!
        return h.span.key(String(i)).attr("title",row(i)).children(
          h.span.class("guess-zone").attr("style","bottom:"+a*100/max+"%;height:"+(b-a)*100/max+"%").children(),
          h.span.class("guess-count").attr("style","height:"+v*100/max+"%").children()
        )
      })
    ),
    h.div.class("guess-axis").children(h.span(resolution?"0":"Below 200"),h.span(resolution?"500":""),h.span(resolution?"1,000":"200 and above")),
    h.p.class("fine").children("Bars show "+n+" reading"+(n===1?"":"s")+". Shading shows the central 90% range for each bar if every guided answer were a coin flip. A bar outside it can happen by chance."),
    h.details.children(h.summary("Compare counts"),h.p.class("fine").children(
      resolution ? "Grouped by midpoint in 50-point intervals. Each starts at its lower bound. The last includes 1,000. " : "The first question splits at 200. ",
      "This comparison uses today’s guided procedure. Older procedures and typed numbers may behave differently. It isn’t a signal test."),
      h.div.children(counts.map((_,i)=>h.p.key(String(i)).children(row(i)))))
  )
}
