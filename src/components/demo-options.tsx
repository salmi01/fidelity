import { Check } from "lucide-react";
import { ary } from "@/i18n/ary";
import { site } from "@/i18n/site";
import { palette } from "@/modules/programs/presentation";
import { theme } from "./pass";

export type Options = { color: string; rewardLabel: string; threshold: string };
type Props = { values: Options; change: (update: Partial<Options>) => void; errors: Set<string> };

export default function DemoOptions({ values, change, errors }: Props) {
  const p = ary.program;
  const t = site.demo;
  return <div className="demo-options">
    <div className="demo-palette" role="group" aria-label={p.color}>
      {palette.map((color, i) => {
        const selected = values.color.toUpperCase() === color;
        return <button type="button" key={color} style={theme(color)} aria-label={p.colors[i]}
          aria-pressed={selected} onClick={() => change({ color })}>{selected && <Check aria-hidden size={20} />}</button>;
      })}
    </div>
    <label>{p.custom} <bdi dir="ltr">HEX</bdi>
      <input dir="ltr" maxLength={7} spellCheck={false} autoComplete="off" value={values.color}
        aria-invalid={errors.has("color")} onChange={e => change({ color: e.target.value })} />
    </label>
    {errors.has("color") && <span role="alert">{t.invalidColor}</span>}
    <label>{p.reward}
      <input dir="auto" maxLength={80} autoComplete="off" value={values.rewardLabel}
        aria-invalid={errors.has("rewardLabel")} onChange={e => change({ rewardLabel: e.target.value })} />
    </label>
    {errors.has("rewardLabel") && <span role="alert">{t.invalidReward}</span>}
    <label>{p.threshold} <small>({p.thresholdHint})</small>
      <input dir="ltr" inputMode="numeric" maxLength={3} autoComplete="off" value={values.threshold}
        aria-invalid={errors.has("threshold")} onChange={e => change({ threshold: e.target.value })} />
    </label>
    {errors.has("threshold") && <span role="alert">{t.invalidThreshold}</span>}
  </div>;
}
