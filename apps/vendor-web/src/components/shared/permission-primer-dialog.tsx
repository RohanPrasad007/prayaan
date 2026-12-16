'use client';

import React, { useState } from 'react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Bell, Camera, ShieldCheck, Check } from 'lucide-react';
import { BRAND_CONFIG } from '@/config/brand';
import { useWorkflowMessages } from '@/i18n/workflow-messages';

interface PermissionPrimerDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onContinue: () => void;
}

export function PermissionPrimerDialog({
  open,
  onOpenChange,
  onContinue,
}: PermissionPrimerDialogProps) {
  const vt = useWorkflowMessages();

  const [notificationsGranted, setNotificationsGranted] = useState(false);
  const [cameraGranted, setCameraGranted] = useState(false);

  const handleEnablePermissions = () => {
    setNotificationsGranted(true);
    setCameraGranted(true);
    if (typeof window !== 'undefined') {
      localStorage.setItem('prayaan_permission_primer_seen', 'true');
    }
    setTimeout(() => {
      onContinue();
      onOpenChange(false);
    }, 400);
  };

  const handleSkip = () => {
    if (typeof window !== 'undefined') {
      localStorage.setItem('prayaan_permission_primer_seen', 'true');
    }
    onContinue();
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md border-border bg-card">
        <DialogHeader>
          <div className="mb-1 flex items-center gap-2">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/25 bg-accent text-primary">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <DialogTitle className="font-space text-lg font-bold text-foreground">
              {vt('m7a5ce702a7f6')}
            </DialogTitle>
          </div>
          <DialogDescription className="text-xs text-muted-foreground">
            {BRAND_CONFIG.name} {vt('m8642b10a25f2')}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3 py-2">
          {/* Notifications item */}
          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/50 p-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
              <Bell className="h-4 w-4" />
            </div>
            <div className="flex-1 text-xs">
              <h5 className="flex items-center justify-between font-bold text-foreground">
                <span>{vt('m0807e33f996f')}</span>
                {notificationsGranted && (
                  <span className="flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                    <Check className="h-3 w-3" /> {vt('m92c1cdfdf4cb')}
                  </span>
                )}
              </h5>
              <p className="mt-0.5 font-sans text-[11px] leading-relaxed text-muted-foreground">
                {vt('m1bd7b8f56ec1')}
              </p>
            </div>
          </div>

          {/* Camera / Storage item */}
          <div className="flex items-start gap-3 rounded-xl border border-border bg-muted/50 p-3">
            <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-border bg-card text-primary">
              <Camera className="h-4 w-4" />
            </div>
            <div className="flex-1 text-xs">
              <h5 className="flex items-center justify-between font-bold text-foreground">
                <span>{vt('me36a6d83d457')}</span>
                {cameraGranted && (
                  <span className="flex items-center gap-0.5 font-mono text-[10px] font-bold text-[#15803D]">
                    <Check className="h-3 w-3" /> {vt('m92c1cdfdf4cb')}
                  </span>
                )}
              </h5>
              <p className="mt-0.5 font-sans text-[11px] leading-relaxed text-muted-foreground">
                {vt('m4e55671a38d7')}
              </p>
            </div>
          </div>
        </div>

        <DialogFooter className="flex-col gap-2 pt-2 sm:flex-row">
          <Button
            variant="ghost"
            size="sm"
            onClick={handleSkip}
            className="text-[#475D50]"
          >
            {vt('m92b3a66dbaf4')}
          </Button>
          <Button size="sm" onClick={handleEnablePermissions}>
            {vt('m82b7b662ceb2')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
