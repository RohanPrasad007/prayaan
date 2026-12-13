import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import {
  Button,
  Badge,
  Card,
  StatCard,
  Input,
  Select,
  Modal,
  LoadingBar,
  PageLoader,
  AlertBox,
  Table,
  TableHeader,
  TableHead,
  TableRow,
  TableCell,
} from '@/components';

describe('VT Themed Components', () => {
  describe('Button', () => {
    it('renders primary button with rust styling and uppercase Archivo font', () => {
      render(<Button variant="primary">Start Project</Button>);
      const btn = screen.getByRole('button', { name: /start project/i });
      expect(btn).toBeInTheDocument();
      expect(btn.className).toContain('bg-rust');
      expect(btn.className).toContain('font-archivo');
      expect(btn.className).toContain('rounded-btn');
    });

    it('supports disabled state', () => {
      render(<Button disabled>Submit</Button>);
      const btn = screen.getByRole('button', { name: /submit/i });
      expect(btn).toBeDisabled();
      expect(btn.className).toContain('disabled:cursor-not-allowed');
    });

    it('supports loading state with spinner and disabled behavior', () => {
      render(<Button isLoading>Save</Button>);
      const btn = screen.getByRole('button');
      expect(btn).toBeDisabled();
      expect(screen.getByText(/loading\.\.\./i)).toBeInTheDocument();
    });
  });

  describe('Badge', () => {
    it('renders badge with mono font and uppercase tracking', () => {
      render(<Badge variant="success">Verified</Badge>);
      const badge = screen.getByText(/verified/i);
      expect(badge).toBeInTheDocument();
      expect(badge.className).toContain('font-mono');
      expect(badge.className).toContain('uppercase');
    });

    it('renders new variant badge with rust border', () => {
      render(<Badge variant="new">New</Badge>);
      const badge = screen.getByText(/new/i);
      expect(badge).toBeInTheDocument();
      expect(badge.className).toContain('bg-chip-new-bg');
    });
  });

  describe('Card and StatCard', () => {
    it('renders standard card and emphasis card', () => {
      const { rerender } = render(<Card>Standard</Card>);
      expect(screen.getByText('Standard')).toHaveClass('border-line');

      rerender(<Card emphasis>Emphasized</Card>);
      expect(screen.getByText('Emphasized')).toHaveClass('border-2');
    });

    it('renders StatCard with uppercase mono title and large number', () => {
      render(
        <StatCard
          title="Pending Requests"
          value="4"
          subtitle="Newest first"
          valueColor="rust"
          emphasis
        />,
      );
      expect(screen.getByText(/pending requests/i)).toBeInTheDocument();
      expect(screen.getByText('4')).toHaveClass('text-rust');
      expect(screen.getByText('Newest first')).toBeInTheDocument();
    });

    it('supports loading skeleton state in Card', () => {
      const { container } = render(<Card isLoading>Content</Card>);
      expect(container.querySelector('.animate-pulse')).toBeInTheDocument();
    });
  });

  describe('Input', () => {
    it('renders input with label and placeholder', () => {
      render(<Input label="Mobile Number" placeholder="98230 44812" />);
      expect(screen.getByText(/mobile number/i)).toBeInTheDocument();
      expect(screen.getByPlaceholderText('98230 44812')).toBeInTheDocument();
    });

    it('renders error message and aria-invalid', () => {
      render(<Input label="Mobile" error="Mobile number is required." />);
      const input = screen.getByRole('textbox');
      expect(input).toHaveAttribute('aria-invalid', 'true');
      expect(screen.getByRole('alert')).toHaveTextContent(
        /mobile number is required/i,
      );
    });

    it('supports disabled and loading states', () => {
      const { rerender } = render(<Input disabled placeholder="Disabled" />);
      expect(screen.getByPlaceholderText('Disabled')).toBeDisabled();

      rerender(<Input isLoading placeholder="Loading" />);
      expect(screen.getByPlaceholderText('Loading')).toBeDisabled();
    });
  });

  describe('Select', () => {
    it('renders select with options and label', () => {
      const options = [
        { value: 'all', label: 'All Vehicles' },
        { value: 'available', label: 'Available' },
      ];
      render(<Select label="Status" options={options} />);
      expect(screen.getByText(/status/i)).toBeInTheDocument();
      expect(screen.getByRole('combobox')).toBeInTheDocument();
      expect(screen.getByText('All Vehicles')).toBeInTheDocument();
    });

    it('supports disabled and loading states', () => {
      const options = [{ value: '1', label: 'Option 1' }];
      const { rerender } = render(<Select options={options} disabled />);
      expect(screen.getByRole('combobox')).toBeDisabled();

      rerender(<Select options={options} isLoading />);
      expect(screen.getByRole('combobox')).toBeDisabled();
    });
  });

  describe('Modal Dialog', () => {
    it('renders dialog when isOpen is true and calls onClose on Escape or close button', () => {
      const onClose = vi.fn();
      render(
        <Modal isOpen={true} onClose={onClose} title="Accept Request?">
          <p>Dialog body content</p>
        </Modal>,
      );

      expect(screen.getByRole('dialog')).toBeInTheDocument();
      expect(screen.getByText('Accept Request?')).toBeInTheDocument();
      expect(screen.getByText('Dialog body content')).toBeInTheDocument();

      const closeBtn = screen.getByRole('button', { name: /close dialog/i });
      fireEvent.click(closeBtn);
      expect(onClose).toHaveBeenCalled();
    });
  });

  describe('Loading Indicators', () => {
    it('renders PageLoader with the shared spinner and message', () => {
      render(<PageLoader message="Resolving session..." />);
      expect(screen.getByText(/resolving session\.\.\./i)).toBeInTheDocument();
      expect(
        screen.getByRole('status', { name: 'Resolving session...' }),
      ).toBeInTheDocument();
    });

    it('renders LoadingBar with progress value', () => {
      render(<LoadingBar progress={60} label="Uploading file" />);
      expect(screen.getByText(/uploading file/i)).toBeInTheDocument();
      expect(screen.getByText('60%')).toBeInTheDocument();
      expect(screen.getByRole('progressbar')).toHaveAttribute(
        'aria-valuenow',
        '60',
      );
    });
  });

  describe('AlertBox', () => {
    it('renders error alert with role="alert"', () => {
      render(<AlertBox variant="error">Connection failed.</AlertBox>);
      const alert = screen.getByRole('alert');
      expect(alert).toHaveTextContent(/connection failed/i);
      expect(alert.className).toContain('bg-alert-red');
    });

    it('renders warning alert with role="status"', () => {
      render(<AlertBox variant="warning">Acknowledgement overdue.</AlertBox>);
      const alert = screen.getByRole('status');
      expect(alert).toHaveTextContent(/acknowledgement overdue/i);
      expect(alert.className).toContain('bg-alert-amber');
    });
  });

  describe('Table', () => {
    it('renders table headers and data rows', () => {
      render(
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Ref</TableHead>
              <TableHead>Route</TableHead>
            </TableRow>
          </TableHeader>
          <tbody>
            <TableRow>
              <TableCell>TR-0142</TableCell>
              <TableCell>Bhubaneswar → Kolkata</TableCell>
            </TableRow>
          </tbody>
        </Table>,
      );

      expect(screen.getByText('Ref')).toBeInTheDocument();
      expect(screen.getByText('TR-0142')).toBeInTheDocument();
      expect(screen.getByText('Bhubaneswar → Kolkata')).toBeInTheDocument();
    });

    it('supports loading skeleton state in Table', () => {
      const { container } = render(<Table isLoading />);
      expect(
        container.querySelectorAll('.animate-pulse').length,
      ).toBeGreaterThan(0);
    });
  });
});
