// Exact coin-flip distribution for this version of the guided procedure.
// A leaf represents a complete path, not an equally likely scale value.
import { nextProbe, settle, startRange, type Range } from "./narrowing.ts"
export const midpoint = ({lo, hi}: Range) => (lo + hi) / 2
export const bucket = (level: number) => Math.min(19, Math.floor(level / 50))
export const probabilities = (precision: number) => {
  const shares = Array<number>(20).fill(0)
  const visit = (range: Range, answered: number, mass: number) => {
    const t = nextProbe({range, answered, precision})
    if (t === null) {
      const i = bucket(midpoint(settle(range)))
      shares[i] = shares[i]! + mass
      return
    }
    visit({...range, hi:t}, answered+1, mass/2)
    visit({...range, lo:t}, answered+1, mass/2)
  }
  visit(startRange,0,1)
  return shares
}

// Scale the binomial weights relative to the mode to avoid underflow at n=10000.
export const band = (n: number, p: number): readonly [number, number] => {
  if (!n || !p) return [0,0]
  if (p === 1) return [n,n]
  const mode = Math.floor((n+1)*p)
  const weights = new Map([[mode,1]])
  let total = 1
  for (const dir of [-1,1]) {
    let w = 1
    for (let i=mode; dir<0 ? i>0 : i<n; i+=dir) {
      w *= dir<0 ? i/(n-i+1)*(1-p)/p : (n-i)/(i+1)*p/(1-p)
      if (w < 1e-16) break
      weights.set(i+dir,w)
      total += w
    }
  }
  const quantile = (q:number) => {
    let sum = 0
    for (let i=mode; ; i--) {
      if (!weights.has(i-1)) {
        for (let k=i; weights.has(k); k++) {
          sum += weights.get(k)!
          if (sum >= q*total) return k
        }
        return n
      }
    }
  }
  return [quantile(.05),quantile(.95)]
}
