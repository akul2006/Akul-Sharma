import React, { useMemo } from 'react';
import { Code2, Cpu, Database, Globe, Layers, Server, Smartphone, Terminal } from 'lucide-react';
import { STANDARD_SKILL_CATEGORIES, type SkillItem } from '../../types/portfolio.ts';

function getSkillIcon(iconKey: string) {
  switch (iconKey) {
    case 'globe':
      return Globe;
    case 'layout':
      return Layers;
    case 'layers':
      return Layers;
    case 'smartphone':
      return Smartphone;
    case 'server':
      return Server;
    case 'database':
      return Database;
    case 'cpu':
      return Cpu;
    case 'terminal':
      return Terminal;
    default:
      return Code2;
  }
}

export function SkillGroupGrid({ skills }: { skills: SkillItem[] }) {
  const publishedSkills = useMemo(
    () =>
      [...skills]
        .filter((s) => s.published !== false)
        .sort((a, b) => (a.orderIndex ?? 0) - (b.orderIndex ?? 0)),
    [skills]
  );

  const activeGroups = useMemo(() => {
    const groups: string[] = [];
    for (const std of STANDARD_SKILL_CATEGORIES) {
      if (publishedSkills.some((s) => s.group === std)) {
        groups.push(std);
      }
    }
    for (const s of publishedSkills) {
      if (s.group && !groups.includes(s.group)) {
        groups.push(s.group);
      }
    }
    return groups;
  }, [publishedSkills]);

  if (publishedSkills.length === 0) {
    return (
      <div
        className="rounded-2xl border p-8 text-sm"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-hairline)',
          color: 'var(--text-muted)',
        }}
      >
        Technology stack entries are managed from the Administrative Dashboard and will appear here once published.
      </div>
    );
  }

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      {activeGroups.map((group) => {
        const items = publishedSkills.filter((s) => s.group === group);
        return (
          <div
            key={group}
            className="rounded-2xl border p-6 flex flex-col"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-hairline)',
            }}
          >
            <h3
              className="font-display text-lg font-semibold mb-4 pb-3 border-b"
              style={{
                color: 'var(--text-primary)',
                borderColor: 'var(--border-hairline)',
              }}
            >
              {group}
            </h3>

            <ul className="space-y-3">
              {items.map((skill) => {
                const Icon = getSkillIcon(skill.iconKey);
                return (
                  <li key={skill.id} className="flex items-start gap-3 text-sm">
                    <span
                      className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border mt-0.5"
                      style={{
                        backgroundColor: 'var(--bg-surface-elevated)',
                        borderColor: 'var(--border-hairline)',
                        color: 'var(--accent-primary)',
                      }}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <p className="font-medium leading-snug" style={{ color: 'var(--text-primary)' }}>
                        {skill.name}
                        {skill.levelLabel ? (
                          <span className="font-normal" style={{ color: 'var(--text-secondary)' }}>
                            {' '}— {skill.levelLabel}
                          </span>
                        ) : null}
                      </p>
                      {skill.description && (
                        <p className="text-xs mt-0.5 leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                          {skill.description}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
    </div>
  );
}
