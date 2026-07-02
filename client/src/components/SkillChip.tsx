import type { CSSProperties } from 'react';
import type { Skill } from '../types';

interface Props {
  skill: Skill;
  selected?: boolean;
  onClick?: () => void;
  showCount?: boolean;
}

export default function SkillChip({ skill, selected, onClick, showCount }: Props) {
  const color = skill.color ?? '#64748b';
  const style: CSSProperties = selected
    ? { background: color, borderColor: color, color: '#fff' }
    : { background: `${color}14`, borderColor: `${color}40`, color };
  return (
    <span
      className={'chip' + (onClick ? ' clickable' : '')}
      style={style}
      onClick={onClick}
      title={skill.category ?? undefined}
    >
      {skill.name}
      {showCount && skill.bullet_count !== undefined && <span className="count">{skill.bullet_count}</span>}
    </span>
  );
}
