import type {
  AdminPortfolioPayload,
  CertificatePreviewStatus,
  ContactInquiry,
  PortfolioState,
} from '../types/portfolio.ts';
import { apiUrl } from '../utils/apiUrl.ts';

export interface PublicPortfolioResponse {
  portfolio: PortfolioState;
  persistenceMode: 'prototype-local' | 'supabase';
}

export interface ContactSubmissionPayload {
  name: string;
  email: string;
  subject: string;
  message: string;
}

export interface ContactSubmissionResult {
  ok: boolean;
  prototypeMode: boolean;
  message: string;
}

export interface UpdateSectionResult<K extends keyof PortfolioState> {
  data: PortfolioState[K];
  publicPortfolio: PortfolioState;
}

export interface CertificatePreviewResolution {
  resolvedImageUrl: string;
  pdfPreviewUrl: string;
  previewStatus: CertificatePreviewStatus;
  previewCheckedAt: string;
}

export interface PortfolioDataProvider {
  getPublicPortfolio(): Promise<PublicPortfolioResponse>;
  submitContactInquiry(payload: ContactSubmissionPayload): Promise<ContactSubmissionResult>;
  getAdminPortfolio(token: string): Promise<AdminPortfolioPayload>;
  updateSection<K extends keyof PortfolioState>(
    section: K,
    data: PortfolioState[K],
    token: string
  ): Promise<UpdateSectionResult<K>>;
  uploadImage(dataUrl: string, token: string): Promise<string>;
  deleteInquiry(id: string, token: string): Promise<void>;
  resolveCertificationPreview(
    payload: {
      verificationUrl: string;
      certificateImageUrl: string;
      pdfPreviewUrl?: string;
      forceRefresh?: boolean;
    },
    token: string
  ): Promise<CertificatePreviewResolution>;
}

/**
 * Active Data Provider talking to Express API routes (/api/*).
 * When Supabase environment variables are configured, a SupabaseDataProvider
 * implementing PortfolioDataProvider can be swapped in cleanly without touching UI components.
 */
class ApiDataProvider implements PortfolioDataProvider {
  async getPublicPortfolio(): Promise<PublicPortfolioResponse> {
    const res = await fetch(apiUrl('/api/portfolio'));
    if (!res.ok) {
      throw new Error('Failed to load portfolio content.');
    }
    return (await res.json()) as PublicPortfolioResponse;
  }

  async submitContactInquiry(payload: ContactSubmissionPayload): Promise<ContactSubmissionResult> {
    const res = await fetch(apiUrl('/api/contact'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json.error || 'Could not submit inquiry.');
    }
    return json as ContactSubmissionResult;
  }

  async getAdminPortfolio(token: string): Promise<AdminPortfolioPayload> {
    const res = await fetch(apiUrl('/api/admin/portfolio'), {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error((err as { error?: string }).error || 'Unauthorized or failed to load admin workspace.');
    }
    return (await res.json()) as AdminPortfolioPayload;
  }

  async updateSection<K extends keyof PortfolioState>(
    section: K,
    data: PortfolioState[K],
    token: string
  ): Promise<UpdateSectionResult<K>> {
    const res = await fetch(apiUrl(`/api/admin/portfolio/${section}`), {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(data),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Failed to save changes.');
    }
    const payload = json as {
      data?: PortfolioState[K];
      publicPortfolio: PortfolioState;
    };
    return {
      data: payload.data ?? data,
      publicPortfolio: payload.publicPortfolio,
    };
  }

  async uploadImage(dataUrl: string, token: string): Promise<string> {
    const res = await fetch(apiUrl('/api/admin/upload'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ dataUrl }),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Failed to upload image.');
    }
    return (json as { url: string }).url;
  }

  async deleteInquiry(id: string, token: string): Promise<void> {
    const res = await fetch(apiUrl(`/api/admin/inquiries/${encodeURIComponent(id)}`), {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) {
      throw new Error('Failed to remove inquiry.');
    }
  }

  async resolveCertificationPreview(
    payload: {
      verificationUrl: string;
      certificateImageUrl: string;
      pdfPreviewUrl?: string;
      forceRefresh?: boolean;
    },
    token: string
  ): Promise<CertificatePreviewResolution> {
    const res = await fetch(apiUrl('/api/admin/certifications/resolve-preview'), {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error((json as { error?: string }).error || 'Failed to resolve certificate preview.');
    }
    return json as CertificatePreviewResolution;
  }
}

export const portfolioService: PortfolioDataProvider = new ApiDataProvider();

export function isSupabaseEnvConfigured(): boolean {
  return Boolean(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY);
}
