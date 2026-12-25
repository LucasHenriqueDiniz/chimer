import { useState, type ReactNode } from "react";
import { Button } from "../../components/Button";
import { Cartridge } from "../../components/Cartridge";
import { Dialog } from "../../components/Dialog";
import { Glyph } from "../../components/Glyph";
import { EjectIcon } from "../../components/icons/icons";
import { useT, type TranslationKey } from "../../i18n";
import { makeCover } from "../maker/covers";
import styles from "./WelcomeTour.module.css";

const plain = (color: string, glyph: string) => ({ gradientFrom: color, gradientTo: color, glyph });
const SQUARES = [
  ["SystemHand", "--system"],
  ["Notification.Default", "--notifications"],
  ["DeviceConnect", "--devices"],
  ["EmptyRecycleBin", "--explorer"],
] as const;

interface Step {
  title: TranslationKey;
  text: TranslationKey;
  color: string;
  scene: ReactNode;
}

const STEPS: Step[] = [
  {
    title: "tour.pick",
    text: "tour.pick.text",
    color: "#ffc94d",
    scene: (
      <div className={styles.shelf}>
        <Cartridge cover={plain("#1f6fe0", "95")} />
        <Cartridge cover={plain("#0b7a70", "98")} />
        <Cartridge cover={plain("#1b8039", "XP")} />
        <Cartridge cover={plain("#6a35e0", "7")} />
      </div>
    ),
  },
  {
    title: "tour.press",
    text: "tour.press.text",
    color: "#ff9d6b",
    scene: (
      <div className={styles.squares}>
        {SQUARES.map(([event, color]) => (
          <span key={event} style={{ background: `var(${color})`, boxShadow: `0 9px 0 var(${color}-deep)` }}>
            <Glyph event={event} size={46} />
          </span>
        ))}
      </div>
    ),
  },
  {
    title: "tour.back",
    text: "tour.back.text",
    color: "#7fc4ff",
    scene: (
      <span className={styles.eject}>
        <EjectIcon size={64} />
      </span>
    ),
  },
  {
    title: "tour.make",
    text: "tour.make.text",
    color: "#ff9ec4",
    scene: (
      <div className={styles.own}>
        <Cartridge cover={makeCover("#cb3676", "cat")} />
      </div>
    ),
  },
];

export function WelcomeTour({ onClose }: { onClose: () => void }) {
  const t = useT();
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const isLast = index === STEPS.length - 1;

  return (
    <Dialog
      title={t(step.title)}
      onClose={onClose}
      scene={
        <div key={index} className={styles.scene} style={{ background: step.color }} aria-hidden="true">
          {step.scene}
        </div>
      }
      footer={
        <div className={styles.footer}>
          <ol aria-label={t("tour.progress", { current: index + 1, total: STEPS.length })}>
            {STEPS.map((s, i) => (
              <li key={s.title} aria-current={i === index ? "step" : undefined} />
            ))}
          </ol>
          {index > 0 && <Button onClick={() => setIndex(index - 1)}>{t("common.back")}</Button>}
          <Button look="sun" onClick={() => (isLast ? onClose() : setIndex(index + 1))}>
            {t(isLast ? "tour.done" : "tour.next")}
          </Button>
        </div>
      }
    >
      <p className={styles.text}>{t(step.text)}</p>
    </Dialog>
  );
}
