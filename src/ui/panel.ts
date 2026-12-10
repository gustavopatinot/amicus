import { STAGE_NAMES } from '../engine/types.ts';
import type { Emotion, GardenState } from '../engine/types.ts';
import { computeDayNumber } from '../engine/mind.ts';

const EMOTION_STYLES: Record<
  Emotion,
  { label: string; bg: string; color: string; dot: string }
> = {
  curioso: { label: 'Curioso', bg: '#e6faf5', color: '#137864', dot: '#4be3c4' },
  feliz: { label: 'Feliz ✨', bg: '#fff6e0', color: '#b06d14', dot: '#eab354' },
  mimado: { label: 'Mimado 💖', bg: '#ffeef4', color: '#bf3b6a', dot: '#eb85a4' },
  aja: { label: '¡Ajá! ✨', bg: '#e6faf5', color: '#137864', dot: '#4be3c4' },
  cuidando: { label: 'Cuidando 🌱', bg: '#eaf5ec', color: '#2f6b40', dot: '#6b9e78' },
  pensando: { label: 'Pensando', bg: '#f1eefc', color: '#5c4b99', dot: '#8c7ae6' },
  preocupado: { label: 'Preocupado', bg: '#fff3e3', color: '#b5601a', dot: '#eab354' },
  triste: { label: 'Triste 💧', bg: '#edf6fc', color: '#3b6f96', dot: '#79b8e6' },
  resiliente: { label: 'Resiliente 🌱', bg: '#eaf5ec', color: '#2f6b40', dot: '#6b9e78' },
  orgulloso: { label: 'Orgulloso 🌸', bg: '#fff6e0', color: '#b06d14', dot: '#eab354' },
  somnoliento: { label: 'Somnoliento', bg: '#fef5e7', color: '#a86518', dot: '#eab354' },
  durmiendo: { label: 'Durmiendo zZz', bg: '#eef0f6', color: '#535c70', dot: '#8d99ae' },
  cargando: { label: 'Cargando ⚡', bg: '#e6faf5', color: '#137864', dot: '#4be3c4' },
  observando: { label: 'Observando 👀', bg: '#f2f4f8', color: '#465066', dot: '#6c7a96' }
};

export class CompanionPanelView {
  private lastDiarySignature = '';

  update(state: GardenState, nowMs = Date.now()): void {
    const b = state.bot;
    const m = state.mind;
    const em = EMOTION_STYLES[b.emotion] ?? EMOTION_STYLES.curioso;

    const pill = document.getElementById('emotionPill');
    if (pill) {
      pill.style.background = em.bg;
      pill.style.color = em.color;
    }
    const dot = document.getElementById('emotionDot');
    if (dot) dot.style.background = em.dot;
    const lbl = document.getElementById('emotionLabel');
    if (lbl) lbl.textContent = em.label;

    const dayBadge = document.getElementById('dayPill');
    if (dayBadge) {
      const day = computeDayNumber(state.presence.firstMetAtMs, nowMs);
      dayBadge.textContent = `Día ${day}`;
    }

    const carryText =
      b.carrying === 'water'
        ? '💧 Agua fresca'
        : b.carrying === 'fert'
          ? '🌿 Abono orgánico'
          : b.carrying === 'seed'
            ? '🌾 Semilla dorada'
            : 'Nada';
    const carryEl = document.getElementById('carryingBadge');
    if (carryEl) carryEl.textContent = carryText;

    const bat = Math.round(b.battery);
    const valBat = document.getElementById('valBattery');
    if (valBat) valBat.textContent = `${bat}%`;
    const barBat = document.getElementById('barBattery');
    if (barBat) {
      barBat.style.width = `${bat}%`;
      barBat.style.background = bat < 28 ? '#e07a5f' : '#4be3c4';
    }

    const conf = Math.round(m.confianza);
    const valConf = document.getElementById('valConfidence');
    if (valConf) valConf.textContent = `${conf}%`;
    const barConf = document.getElementById('barConfidence');
    if (barConf) barConf.style.width = `${conf}%`;

    document.getElementById('chipDock')?.classList.toggle('found', m.knowsDock);
    document.getElementById('chipWater')?.classList.toggle('found', m.knowsWater);
    document.getElementById('chipFert')?.classList.toggle('found', m.knowsFert);
    document.getElementById('chipSeeds')?.classList.toggle('found', m.knowsSeeds);

    const kw = Math.round(m.sabeAgua);
    const kf = Math.round(m.sabeAbono);
    const valKW = document.getElementById('valKnowWater');
    if (valKW) valKW.textContent = `${kw}%`;
    const barKW = document.getElementById('barKnowWater');
    if (barKW) barKW.style.width = `${kw}%`;

    const valKF = document.getElementById('valKnowFert');
    if (valKF) valKF.textContent = `${kf}%`;
    const barKF = document.getElementById('barKnowFert');
    if (barKF) barKF.style.width = `${kf}%`;

    const capBadge = document.getElementById('capBadge');
    if (capBadge) {
      capBadge.textContent = `Capacidad: ${m.maxPlants} ${m.maxPlants === 1 ? 'planta' : 'plantas'}`;
    }

    const statActive = document.getElementById('statActive');
    if (statActive) {
      statActive.textContent = String(state.plants.filter((p) => p.state === 'alive').length);
    }
    const statBlooms = document.getElementById('statBlooms');
    if (statBlooms) statBlooms.textContent = String(m.bloomsTotal);
    const statLessons = document.getElementById('statLessons');
    if (statLessons) statLessons.textContent = String(m.lessonsTotal);

    const sig = state.diary.map((d) => d.id).join('|');
    if (sig !== this.lastDiarySignature) {
      this.lastDiarySignature = sig;
      this.renderDiary(state);
    }
  }

  private renderDiary(state: GardenState): void {
    const list = document.getElementById('diaryList');
    if (!list) return;
    list.innerHTML = '';
    for (const entry of state.diary) {
      const div = document.createElement('div');
      div.className = `diary-item ${entry.tone !== 'normal' ? entry.tone : ''}`.trim();
      div.textContent = entry.text;
      list.appendChild(div);
    }
  }

  updatePlantPopover(
    state: GardenState,
    selectedPlantId: number | null,
    stageWidth: number,
    gridToIso: (gx: number, gy: number) => { x: number; y: number }
  ): void {
    const pop = document.getElementById('plantPopover');
    if (!pop) return;
    const p = state.plants.find((pl) => pl.id === selectedPlantId);
    if (!p) {
      pop.classList.add('hidden');
      return;
    }

    const pos = gridToIso(p.x + 0.5, p.y + 0.5);
    const left = Math.max(10, Math.min(stageWidth - 195, pos.x - 85));
    const top = Math.max(10, pos.y - 128);
    pop.style.left = `${left}px`;
    pop.style.top = `${top}px`;
    pop.classList.remove('hidden');

    const popName = document.getElementById('popName');
    if (popName) popName.textContent = p.state === 'wilted' ? 'Plantita marchita' : p.species.name;
    const popStage = document.getElementById('popStage');
    if (popStage) popStage.textContent = p.state === 'wilted' ? 'Lección' : STAGE_NAMES[p.stage];

    const popWater = document.getElementById('popWater');
    if (popWater) popWater.style.width = `${Math.round(p.water)}%`;
    const popNutr = document.getElementById('popNutr');
    if (popNutr) popNutr.style.width = `${Math.round(p.nutrients)}%`;
    const popHealth = document.getElementById('popHealth');
    if (popHealth) popHealth.style.width = `${Math.round(p.health)}%`;
    const popGrowth = document.getElementById('popGrowth');
    if (popGrowth) popGrowth.style.width = `${Math.round(p.growth)}%`;
  }
}
