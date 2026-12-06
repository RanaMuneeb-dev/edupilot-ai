import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle } from 'lucide-react';
import { api } from '../../services/api';
import { Badge } from './UI';

export interface AiStatusResponse {
  configured: boolean;
  provider: string;
  model: string;
  setupInstructions: string;
}

interface AiStatusBannerProps {
  className?: string;
  compact?: boolean;
}

export const AiStatusBanner: React.FC<AiStatusBannerProps> = ({
  className = '',
  compact = false,
}) => {
  const { data: aiStatus } = useQuery({
    queryKey: ['ai-status'],
    staleTime: 60_000,
    queryFn: async () => {
      const res = await api.get<AiStatusResponse>('/ai/status');
      return res.data;
    },
  });

  if (!aiStatus || aiStatus.configured) {
    return null;
  }

  return (
    <div
      className={`${
        compact ? 'p-3.5 rounded-2xl' : 'p-4 rounded-[20px]'
      } bg-warning/10 border border-warning/30 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${className}`}
    >
      <div className="flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-warning shrink-0 mt-0.5" />
        <div className="text-xs sm:text-sm">
          <p className="font-semibold text-text">
            AI Provider Not Configured ({aiStatus.provider})
          </p>
          <p className="text-muted mt-0.5">{aiStatus.setupInstructions}</p>
        </div>
      </div>
      <Badge variant="warning" className="shrink-0">
        API Key Required
      </Badge>
    </div>
  );
};
