/** Asks for the authenticator code when the API requires a TOTP-verified session. Mounted once. */

'use client';

import { useState, useSyncExternalStore } from 'react';
import { Button, Input, Modal, ModalBody, ModalContent, ModalFooter, ModalHeader } from '@/lib/heroui';
import { Alert } from '@/components/ui';
import { mfaStepUp, verifyMfaCode } from '@/lib/mfaSession';
import { describeMfaError } from '@/lib/mfaStepUp';

function CodeForm() {
  const [code, setCode] = useState('');
  const [message, setMessage] = useState(null);
  const [verifying, setVerifying] = useState(false);
  const canSubmit = code.length >= 6 && !verifying;

  const submit = async (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    setVerifying(true);
    setMessage(null);
    try {
      await verifyMfaCode(code);
      mfaStepUp.settle(true);
    } catch (error) {
      setMessage(describeMfaError(error.response?.status, error.response?.data?.detail));
      setCode('');
    } finally {
      setVerifying(false);
    }
  };

  return (
    <form onSubmit={submit}>
      <ModalBody className="space-y-3">
        <p className="text-sm text-gray-600">Enter the 6-digit code from your authenticator app to continue.</p>
        <Input
          label="Authenticator code"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={8}
          autoFocus
          value={code}
          onValueChange={(value) => setCode(value.replace(/\D/g, ''))}
        />
        {message && <Alert variant="danger" title="Not verified" message={message} />}
      </ModalBody>
      <ModalFooter className="gap-2">
        <Button variant="secondary" onPress={() => mfaStepUp.settle(false)}>Cancel</Button>
        <Button type="submit" color="primary" isLoading={verifying} isDisabled={!canSubmit}>Verify</Button>
      </ModalFooter>
    </form>
  );
}

export default function MfaStepUpDialog() {
  const isOpen = useSyncExternalStore(mfaStepUp.subscribe, mfaStepUp.isOpen, () => false);
  return (
    <Modal
      isOpen={isOpen}
      onOpenChange={(open) => !open && mfaStepUp.settle(false)}
      isDismissable={false}
      hideCloseButton
      size="sm"
    >
      <ModalContent>
        <ModalHeader>Verify it is you</ModalHeader>
        {/* Mounted only while open, so each prompt starts empty. */}
        {isOpen && <CodeForm />}
      </ModalContent>
    </Modal>
  );
}
