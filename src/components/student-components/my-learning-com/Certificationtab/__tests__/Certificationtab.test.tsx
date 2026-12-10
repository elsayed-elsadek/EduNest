import { render, screen } from '@testing-library/react';
import type { ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';
import CertificationTab from '../Certificationtab';
import type { Certificate } from '../../../../../types/student-role-types/Certificate.types';

type CertificationTabProps = ComponentProps<typeof CertificationTab>;

function makeCertificate(id: string, mentorshipTitle: string): Certificate {
  return {
    id,
    studentFullName: 'Jane Student',
    mentorFullName: 'John Mentor',
    mentorshipTitle,
    mentorshipSubtitle: '',
    issuedAt: 'January 1, 2026',
    rank: 1,
    credentialId: `EN-${id}`,
  };
}

function renderTab(overrides: Partial<CertificationTabProps> = {}) {
  const props: CertificationTabProps = {
    certificates: [],
    loading: false,
    currentPage: 1,
    totalPages: 0,
    totalElements: 0,
    pageSize: 5,
    onPageChange: vi.fn(),
    ...overrides,
  };

  return render(<CertificationTab {...props} />);
}

/** The summary is split across nested spans, so match on the paragraph's full text. */
function getSummaryTexts(): string[] {
  return screen
    .getAllByText((_, element) => {
      if (element?.tagName !== 'P') return false;
      return (element.textContent ?? '').startsWith('Showing ');
    })
    .map(element => element.textContent ?? '');
}

/** Card-only marker: it is not repeated by the hidden PDF document. */
function getCardCount(): number {
  return screen.queryAllByText('Official Credential').length;
}

describe('CertificationTab empty state', () => {
  it('shows only the empty-state panel when there are zero certificates', () => {
    renderTab({ certificates: [], totalElements: 0, totalPages: 0, currentPage: 1 });

    expect(screen.getByText('No certificates yet')).toBeInTheDocument();
    expect(screen.queryByText('No certificates')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: '1' })).not.toBeInTheDocument();
    expect(
      screen.queryByText((_, element) => element?.tagName === 'P' && (element.textContent ?? '').startsWith('Showing '))
    ).not.toBeInTheDocument();
    expect(getCardCount()).toBe(0);
  });
});

describe('CertificationTab with certificates', () => {
  it('renders the singular summary, page button 1 and a single card for one certificate', () => {
    renderTab({
      certificates: [makeCertificate('1', 'Advanced React')],
      totalElements: 1,
      totalPages: 1,
      currentPage: 1,
    });

    expect(getSummaryTexts()).toEqual(['Showing 1–1 of 1 credential']);
    expect(screen.getByRole('button', { name: '1' })).toBeInTheDocument();
    expect(getCardCount()).toBe(1);
    expect(screen.getByText('Mentorship: Advanced React')).toBeInTheDocument();
    expect(screen.queryByText('No certificates yet')).not.toBeInTheDocument();
  });

  it('renders the plural summary, pagination buttons and every card on the page', () => {
    renderTab({
      certificates: [
        makeCertificate('1', 'Advanced React'),
        makeCertificate('2', 'Data Structures'),
      ],
      totalElements: 12,
      totalPages: 6,
      currentPage: 1,
      pageSize: 2,
    });

    expect(getSummaryTexts()).toEqual([
      'Showing 1–2 of 12 credentials',
      'Showing 1–2 of 12 credentials',
    ]);
    expect(screen.getAllByRole('button', { name: '1' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: '2' })).toHaveLength(2);
    expect(screen.getAllByRole('button', { name: '3' })).toHaveLength(2);
    expect(getCardCount()).toBe(2);
    expect(screen.getByText('Mentorship: Advanced React')).toBeInTheDocument();
    expect(screen.getByText('Mentorship: Data Structures')).toBeInTheDocument();
    expect(screen.queryByText('No certificates yet')).not.toBeInTheDocument();
  });
});

describe('CertificationTab loading state', () => {
  it('hides pagination and the empty-state panel while skeletons render', () => {
    const { container } = renderTab({ certificates: [], loading: true, totalElements: 0, totalPages: 0 });

    expect(screen.queryByText('No certificates yet')).not.toBeInTheDocument();
    expect(getSummaryTextsSafe()).toEqual([]);
    expect(screen.queryByRole('button', { name: '1' })).not.toBeInTheDocument();
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0);
  });
});

function getSummaryTextsSafe(): string[] {
  return screen
    .queryAllByText((_, element) => {
      if (element?.tagName !== 'P') return false;
      return (element.textContent ?? '').startsWith('Showing ');
    })
    .map(element => element.textContent ?? '');
}
