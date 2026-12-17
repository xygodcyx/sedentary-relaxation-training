import { STAGES, STAGE_ORDER } from '../data/stages';
import type { ZoneId } from '../types/game';

interface BodyBlueprintProps {
  stiffness: Record<ZoneId, number>;
  selectedZone: ZoneId;
  onSelectZone: (zone: ZoneId) => void;
  onStartZone: (zone: ZoneId) => void;
}

interface CalloutMeta {
  zone: ZoneId;
  anchorX: number;
  anchorY: number;
  elbowX: number;
  elbowY: number;
  tagX: number;
  tagY: number;
  label: string;
}

const CALLOUTS: CalloutMeta[] = [
  {
    zone: 'breath',
    anchorX: 168,
    anchorY: 62,
    elbowX: 215,
    elbowY: 42,
    tagX: 218,
    tagY: 22,
    label: '05 眼肌呼吸',
  },
  {
    zone: 'neck',
    anchorX: 146,
    anchorY: 102,
    elbowX: 106,
    elbowY: 96,
    tagX: 10,
    tagY: 76,
    label: '01 颈椎',
  },
  {
    zone: 'shoulder',
    anchorX: 204,
    anchorY: 132,
    elbowX: 230,
    elbowY: 120,
    tagX: 218,
    tagY: 100,
    label: '02 斜方肌',
  },
  {
    zone: 'spine',
    anchorX: 144,
    anchorY: 186,
    elbowX: 108,
    elbowY: 196,
    tagX: 10,
    tagY: 176,
    label: '04 胸椎',
  },
  {
    zone: 'wrist',
    anchorX: 214,
    anchorY: 242,
    elbowX: 236,
    elbowY: 256,
    tagX: 218,
    tagY: 236,
    label: '03 腕管',
  },
];

export function BodyBlueprint({
  stiffness,
  selectedZone,
  onSelectZone,
  onStartZone,
}: BodyBlueprintProps) {
  const avgStiffness = Math.round(
    STAGE_ORDER.reduce((sum, z) => sum + stiffness[z], 0) / STAGE_ORDER.length,
  );
  const clearedCount = STAGE_ORDER.filter((z) => stiffness[z] === 0).length;

  const zoneFill = (zone: ZoneId) => {
    if (stiffness[zone] === 0) return '#B8F227';
    return selectedZone === zone ? '#FF521B' : '#FFFFFF';
  };

  return (
    <section className="nb-card blueprint-panel" aria-label="身体僵硬扫描蓝图">
      <div className="panel-head">
        <div>
          <div className="eyebrow-tag">SCAN // RIG-05</div>
          <h2 className="panel-title">工位僵硬诊断图</h2>
        </div>
        <div className={`status-stamp ${avgStiffness === 0 ? 'is-clear' : 'is-alert'}`}>
          {avgStiffness === 0 ? 'ALL CLEAR' : `僵硬 ${avgStiffness}%`}
        </div>
      </div>

      <div className="blueprint-stage">
        <svg
          viewBox="0 0 340 310"
          className="blueprint-svg"
          role="img"
          aria-label="久坐人群上肢与脊柱交互示意图"
        >
          {/* Drafting border and corner crosshairs */}
          <rect
            x="6"
            y="6"
            width="328"
            height="298"
            fill="#F8F5EE"
            stroke="#121212"
            strokeWidth="2"
            strokeDasharray="6 4"
          />
          <path d="M16 16h10M21 11v10M314 16h10M319 11v10M16 294h10M21 289v10M314 294h10M319 289v10" stroke="#121212" strokeWidth="1.5" />

          {/* Chair / Desk reference line */}
          <line x1="88" y1="282" x2="232" y2="282" stroke="#121212" strokeWidth="3" />
          <line x1="106" y1="282" x2="106" y2="296" stroke="#121212" strokeWidth="3" />
          <line x1="214" y1="282" x2="214" y2="296" stroke="#121212" strokeWidth="3" />
          <rect x="118" y="264" width="84" height="18" fill="#E4DEC9" stroke="#121212" strokeWidth="2.5" />

          {/* Geometric Seated Upper Body */}
          {/* Torso / Spine */}
          <g
            className="rig-hotspot"
            onClick={() => onSelectZone('spine')}
            onDoubleClick={() => onStartZone('spine')}
          >
            <path
              d="M124 134 L196 134 L188 264 L132 264 Z"
              fill={zoneFill('spine')}
              stroke="#121212"
              strokeWidth="3"
            />
            {/* Vertebrae blocks */}
            {[150, 172, 194, 216, 238].map((y, idx) => (
              <rect
                key={y}
                x={stiffness.spine > 0 ? 152 + (idx % 2 === 0 ? -3 : 3) : 152}
                y={y}
                width="16"
                height="12"
                fill={stiffness.spine === 0 ? '#121212' : '#FF521B'}
                stroke="#121212"
                strokeWidth="2"
              />
            ))}
          </g>

          {/* Left & Right Shoulders / Traps */}
          <g
            className="rig-hotspot"
            onClick={() => onSelectZone('shoulder')}
            onDoubleClick={() => onStartZone('shoulder')}
          >
            <path
              d="M104 140 L144 114 L176 114 L216 140 L204 162 L116 162 Z"
              fill={zoneFill('shoulder')}
              stroke="#121212"
              strokeWidth="3"
            />
            {stiffness.shoulder > 0 && (
              <>
                <path d="M110 116 L118 106 L124 114 L132 104" fill="none" stroke="#FF521B" strokeWidth="2.5" />
                <path d="M188 104 L196 114 L202 106 L210 116" fill="none" stroke="#FF521B" strokeWidth="2.5" />
              </>
            )}
          </g>

          {/* Arms + Wrists */}
          <g
            className="rig-hotspot"
            onClick={() => onSelectZone('wrist')}
            onDoubleClick={() => onStartZone('wrist')}
          >
            {/* Left arm */}
            <path
              d="M104 144 L94 234 L120 234 L124 162 Z"
              fill="#FFFFFF"
              stroke="#121212"
              strokeWidth="3"
            />
            {/* Right arm */}
            <path
              d="M216 144 L226 234 L200 234 L196 162 Z"
              fill="#FFFFFF"
              stroke="#121212"
              strokeWidth="3"
            />
            {/* Left wrist cuff */}
            <rect
              x="92"
              y="228"
              width="30"
              height="24"
              fill={zoneFill('wrist')}
              stroke="#121212"
              strokeWidth="3"
            />
            {/* Right wrist cuff */}
            <rect
              x="198"
              y="228"
              width="30"
              height="24"
              fill={zoneFill('wrist')}
              stroke="#121212"
              strokeWidth="3"
            />
          </g>

          {/* Neck C1-C7 */}
          <g
            className="rig-hotspot"
            onClick={() => onSelectZone('neck')}
            onDoubleClick={() => onStartZone('neck')}
          >
            <rect
              x="146"
              y="90"
              width="28"
              height="28"
              fill={zoneFill('neck')}
              stroke="#121212"
              strokeWidth="3"
            />
            <line x1="146" y1="100" x2="174" y2="100" stroke="#121212" strokeWidth="2" />
            <line x1="146" y1="109" x2="174" y2="109" stroke="#121212" strokeWidth="2" />
          </g>

          {/* Head / Eye & Breath */}
          <g
            className="rig-hotspot"
            onClick={() => onSelectZone('breath')}
            onDoubleClick={() => onStartZone('breath')}
          >
            <rect
              x="132"
              y="32"
              width="56"
              height="60"
              fill={zoneFill('breath')}
              stroke="#121212"
              strokeWidth="3"
            />
            {/* Visor / Eye Strip */}
            <rect
              x="140"
              y="48"
              width="40"
              height="16"
              fill={stiffness.breath === 0 ? '#121212' : '#2457FF'}
              stroke="#121212"
              strokeWidth="2.5"
            />
            <rect x="148" y="54" width="6" height="4" fill="#FFFFFF" />
            <rect x="166" y="54" width="6" height="4" fill="#FFFFFF" />
            {/* Breath bar */}
            <line x1="148" y1="76" x2="172" y2="76" stroke="#121212" strokeWidth="3" />
          </g>

          {/* Leader Lines & Interactive Neo-Brutalist Tags */}
          {CALLOUTS.map((item) => {
            const val = stiffness[item.zone];
            const isSelected = selectedZone === item.zone;
            const isClear = val === 0;
            const tagBg = isClear ? '#B8F227' : isSelected ? '#121212' : '#FFFFFF';
            const tagText = isClear ? '#121212' : isSelected ? '#FFFFFF' : '#121212';
            const badgeBg = isClear ? '#121212' : '#FF521B';
            const badgeText = isClear ? '#B8F227' : '#FFFFFF';

            return (
              <g
                key={item.zone}
                className="rig-hotspot"
                onClick={() => onSelectZone(item.zone)}
                onDoubleClick={() => onStartZone(item.zone)}
              >
                <polyline
                  points={`${item.anchorX},${item.anchorY} ${item.elbowX},${item.elbowY} ${
                    item.tagX < 150 ? item.tagX + 108 : item.tagX
                  },${item.tagY + 19}`}
                  fill="none"
                  stroke="#121212"
                  strokeWidth={isSelected ? '3' : '2'}
                />
                <circle
                  cx={item.anchorX}
                  cy={item.anchorY}
                  r={isSelected ? '5.5' : '4'}
                  fill={isClear ? '#B8F227' : '#FF521B'}
                  stroke="#121212"
                  strokeWidth="2"
                />
                {/* Hard offset shadow */}
                <rect x={item.tagX + 3} y={item.tagY + 3} width="110" height="38" fill="#121212" />
                <rect
                  x={item.tagX}
                  y={item.tagY}
                  width="110"
                  height="38"
                  fill={tagBg}
                  stroke="#121212"
                  strokeWidth="2.5"
                />
                <text
                  x={item.tagX + 8}
                  y={item.tagY + 15}
                  fontSize="10.5"
                  fontWeight="800"
                  fill={tagText}
                  fontFamily="ui-monospace, Menlo, monospace"
                >
                  {item.label}
                </text>
                <rect
                  x={item.tagX + 8}
                  y={item.tagY + 21}
                  width="54"
                  height="12"
                  fill={badgeBg}
                />
                <text
                  x={item.tagX + 35}
                  y={item.tagY + 30}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight="800"
                  fill={badgeText}
                  fontFamily="ui-monospace, Menlo, monospace"
                >
                  {isClear ? 'UNLOCKED' : `${val}% 紧绷`}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Zone Quick Action Footer */}
      <div className="blueprint-footer">
        <div className="tension-summary">
          <div className="tension-row">
            <span className="mono-label">已解锁部位 {clearedCount}/5</span>
            <span className="mono-label">当前选中：{STAGES[selectedZone].title}</span>
          </div>
          <div className="nb-meter" aria-label={`综合放松进度 ${100 - avgStiffness}%`}>
            <div
              className="nb-meter-fill is-volt"
              style={{ width: `${Math.max(0, 100 - avgStiffness)}%` }}
            />
          </div>
        </div>
        <button
          type="button"
          className="nb-btn nb-btn-ink nb-btn-sm"
          onClick={() => onStartZone(selectedZone)}
        >
          单练「{STAGES[selectedZone].title}」
        </button>
      </div>
    </section>
  );
}
