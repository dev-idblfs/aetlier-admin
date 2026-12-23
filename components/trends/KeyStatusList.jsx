'use client';

import { API_KEY_INFO } from '@/lib/trends/presentation';
import { CheckCircle, AlertTriangle } from '@/lib/icons';
import { instagramProblem } from './instagramProblem';

/** Connected / missing state for each API key the trends feature uses. */
export default function KeyStatusList({ envKeys, instagram, isLoading }) {
  return (
    <ul className="grid gap-2 md:grid-cols-2">
      {API_KEY_INFO.map((key) => {
        const known = envKeys && Object.prototype.hasOwnProperty.call(envKeys, key.name);
        const isInstagram = key.name === 'INSTAGRAM_ACCESS_TOKEN' && instagram;
        const problem = isInstagram ? instagramProblem(instagram) : '';
        const connected = isInstagram ? !problem : Boolean(envKeys?.[key.name]);

        let tone = 'bg-default-100 text-default-600';
        let label = 'Checking…';
        let Icon = null;
        if (!isLoading && known) {
          tone = connected ? 'bg-success-50 text-success-800' : 'bg-warning-50 text-warning-800';
          label = connected ? 'Connected' : 'Missing';
          Icon = connected ? CheckCircle : AlertTriangle;
        } else if (!isLoading && !known) {
          label = 'Unknown';
        }

        return (
          <li key={key.name} className="flex items-start justify-between gap-3 rounded-xl border border-default-200 bg-content1 p-3">
            <div className="min-w-0">
              <p className="text-sm font-medium text-default-900">{key.label}</p>
              <p className="text-xs text-default-500">{key.purpose}</p>
              {problem && !isLoading && <p className="text-xs text-warning-700">{problem}</p>}
            </div>
            <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>
              {Icon && <Icon className="h-3.5 w-3.5" />}
              {label}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
