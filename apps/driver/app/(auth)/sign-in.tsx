import { Text } from '@/src/i18n/NativeText';
import { driverError, driverCopy, useAppLanguage } from '@/src/i18n/copy';
import { LanguageSelector } from '@/src/components/LanguageSelector';

import React, { useState, useEffect, useRef } from 'react';
import { View, TouchableOpacity } from 'react-native';
import { useRouter } from 'expo-router';
import { ScreenWrapper } from '@/src/components/layout/ScreenWrapper';
import { Header } from '@/src/components/layout/Header';
import { TextInput } from '@/src/components/ui/TextInput';
import { OTPInput } from '@/src/components/ui/OTPInput';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { PrayaanLogoMark } from '@/src/components/ui/PrayaanBrand';
import { authRepository } from '@/src/repositories';
import { useAuthStore } from '@/src/stores/useAuthStore';
import { APP_CONFIG } from '@/src/constants/config';

// RFC 5322 simplified email regex
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function SignInScreen() {
  useAppLanguage();

  const router = useRouter();

  // Form State
  const [email, setEmail] = useState('');
  const [activationCode, setActivationCode] = useState('');
  const [showActivationInput, setShowActivationInput] = useState(false);
  const [otp, setOtp] = useState('');
  const [challengeId, setChallengeId] = useState('');
  const [maskedEmail, setMaskedEmail] = useState('');
  const [otpSent, setOtpSent] = useState(false);

  // Status & Validation State
  const [isLoading, setIsLoading] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);
  const [otpError, setOtpError] = useState<string | null>(null);
  const [rejectionNotice, setRejectionNotice] = useState<string | null>(null);

  // 30-Second Resend Cooldown Timer
  const [countdown, setCountdown] = useState<number>(0);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (countdown > 0) {
      timerRef.current = setTimeout(() => {
        setCountdown((prev) => prev - 1);
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [countdown]);

  const handleEmailChange = (text: string) => {
    const trimmed = text.trim();
    setEmail(trimmed);
    setRejectionNotice(null);

    if (trimmed.length === 0) {
      setEmailError(null);
    } else if (!EMAIL_REGEX.test(trimmed)) {
      setEmailError(
        'Please enter a valid email address (e.g. driver@logistics.in)',
      );
    } else {
      setEmailError(null);
    }
  };

  const isEmailValid = email.length > 0 && EMAIL_REGEX.test(email);
  const isActivationValid =
    !showActivationInput ||
    activationCode.length === 0 ||
    activationCode.length === 32;

  const handleRequestOTP = async (targetEmailOverride?: string) => {
    const targetEmail = (targetEmailOverride || email).trim();

    if (!EMAIL_REGEX.test(targetEmail)) {
      setEmailError('Please enter a valid email address');
      return;
    }

    if (
      showActivationInput &&
      activationCode.length > 0 &&
      activationCode.length < 32
    ) {
      setRejectionNotice(
        `Incomplete activation code: ${activationCode.length}/32 hex characters entered.`,
      );
      return;
    }

    setIsLoading(true);
    setRejectionNotice(null);
    setOtpError(null);

    const effectiveCode =
      showActivationInput && activationCode.length === 32
        ? activationCode.trim().toUpperCase()
        : null;

    if (authRepository.setActivationCode) {
      authRepository.setActivationCode(effectiveCode);
    }

    try {
      useAuthStore.getState().beginSignIn();
      const result = await authRepository.requestOTP(targetEmail);
      if (result.success) {
        setChallengeId(result.data.challengeId);
        setMaskedEmail(result.data.maskedEmail || targetEmail);
        setOtpSent(true);
        setOtp('');
        setCountdown(30);
      } else {
        setRejectionNotice(result.error.message);
      }
    } catch {
      setRejectionNotice(
        'Unable to process authentication request. Please try again.',
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOTP = async () => {
    if (!otp || otp.length < 6) {
      setOtpError('Please enter the full 6-digit verification code.');
      return;
    }

    setIsLoading(true);
    setOtpError(null);

    try {
      const result = await authRepository.verifyOTP(challengeId, email, otp);
      if (result.success) {
        const outcome = await useAuthStore.getState().resolveSession();
        if (outcome.targetRoute) {
          router.replace(outcome.targetRoute as any);
        } else {
          setOtpError(
            outcome.error?.message ||
              'Your Driver profile could not be verified. Retry sign-in or contact your Fleet operator.',
          );
        }
      } else {
        setOtpError(result.error.message);
        setOtp('');
      }
    } catch {
      setOtpError('Verification failed. Please check connection.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleChangeEmail = () => {
    setOtpSent(false);
    setOtp('');
    setOtpError(null);
    setRejectionNotice(null);
    if (timerRef.current) clearTimeout(timerRef.current);
    setCountdown(0);
  };

  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Driver Sign-In')}
          showBack={otpSent}
          onBack={handleChangeEmail}
        />
      }
      scrollable
    >
      <View className="flex-col gap-4">
        <LanguageSelector />
        {/* Welcome Brand Header */}
        <View className="bg-primary p-5 rounded-2xl border border-primary-container flex-col gap-2">
          <View className="flex-row items-center gap-3">
            <View className="w-10 h-10 rounded-xl bg-white/15 items-center justify-center">
              <PrayaanLogoMark size={28} />
            </View>
            <Text className="text-2xl font-space-bold text-on-primary flex-1">
              {driverCopy('Welcome to {value0}', {
                value0: APP_CONFIG.BRAND_NAME,
              })}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-primary-container leading-relaxed">
            {driverCopy(
              'Enter your registered email address to log in to your in-cab freight console.',
            )}
          </Text>
        </View>

        {/* Step 1: Email Address Entry */}
        {!otpSent ? (
          <Card level={2} title={driverCopy('Login Credentials')}>
            <TextInput
              label={driverCopy('Registered Email Address')}
              value={email}
              onChangeText={handleEmailChange}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              placeholder={driverCopy('driver@example.com')}
              helperText={driverError(
                emailError
                  ? emailError
                  : isEmailValid
                    ? driverCopy('✓ Valid email format')
                    : driverCopy('Enter your registered work email'),
              )}
              error={driverError(emailError || rejectionNotice || undefined)}
            />

            <TouchableOpacity
              activeOpacity={0.7}
              onPress={() => setShowActivationInput((prev) => !prev)}
              className="my-2 py-1"
            >
              <Text className="text-xs font-work-bold text-primary">
                {showActivationInput
                  ? driverCopy('− Hide Activation Code')
                  : driverCopy(
                      '+ First-time login? Enter Fleet Activation Code',
                    )}
              </Text>
            </TouchableOpacity>

            {showActivationInput && (
              <View className="mb-2">
                <TextInput
                  label={driverCopy('Fleet Activation Code (32-character Hex)')}
                  value={activationCode}
                  onChangeText={(text) => {
                    const clean = text
                      .replace(/[^0-9A-Fa-f]/g, '')
                      .slice(0, 32)
                      .toUpperCase();
                    setActivationCode(clean);
                    if (authRepository.setActivationCode) {
                      authRepository.setActivationCode(clean || null);
                    }
                  }}
                  autoCapitalize="characters"
                  autoCorrect={false}
                  placeholder={driverCopy(
                    'e.g. 4F8A9B2C1D0E3F4A5B6C7D8E9F0A1B2C',
                  )}
                  helperText={
                    activationCode.length > 0 && activationCode.length < 32
                      ? driverCopy(
                          '⚠️ Incomplete code: {value0}/32 hex characters',
                          { value0: activationCode.length },
                        )
                      : activationCode.length === 32
                        ? driverCopy('✓ Valid 32-character activation code')
                        : driverCopy(
                            'Provided by your fleet operator for initial mobile app binding',
                          )
                  }
                />
              </View>
            )}

            {/* Rejection Alert for Unknown Accounts */}
            {rejectionNotice ? (
              <View className="bg-error-container/30 border-2 border-error p-3 rounded my-2">
                <Text className="text-xs font-space-bold text-error">
                  {driverCopy('ACCESS NOT AUTHORIZED')}
                </Text>
                <Text className="text-xs font-work text-on-surface mt-1 leading-relaxed">
                  {driverError(rejectionNotice)}
                </Text>
              </View>
            ) : null}

            <Button
              variant="primary"
              size="lg"
              title={driverCopy('REQUEST VERIFICATION CODE →')}
              onPress={() => handleRequestOTP()}
              loading={isLoading}
              disabled={!isEmailValid || !isActivationValid}
              className="mt-3"
            />
          </Card>
        ) : (
          /* Step 2: Verification Code Entry */
          <Card level={2} title={driverCopy('Enter Verification Code')}>
            <View className="bg-primary-fixed border border-primary/25 p-3.5 rounded-xl mb-3 flex-row items-center justify-between">
              <View className="flex-1 pr-2">
                <Text className="text-xs font-mono-bold text-primary">
                  {driverCopy('Code sent to {value0}', {
                    value0: maskedEmail || email,
                  })}
                </Text>
                <Text className="text-[11px] font-work text-on-surface-variant mt-0.5">
                  {driverCopy('Check your email inbox for the 6-digit code.')}
                </Text>
              </View>
              <TouchableOpacity
                activeOpacity={0.7}
                onPress={handleChangeEmail}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                className="min-h-[40px] justify-center px-2"
              >
                <Text className="text-xs font-mono-bold text-primary underline">
                  {driverCopy('Change')}
                </Text>
              </TouchableOpacity>
            </View>

            <OTPInput
              label={driverCopy('6-Digit Verification Code')}
              timerText={
                countdown > 0
                  ? driverCopy('Resend in {value0}s', { value0: countdown })
                  : driverCopy('Resend ready')
              }
              value={otp}
              onChange={(val) => {
                setOtp(val);
                setOtpError(null);
              }}
              error={driverError(otpError || undefined)}
            />

            {otpError ? (
              <View className="bg-error-container/30 border border-error p-2.5 rounded my-1.5">
                <Text className="text-xs font-space-bold text-error">
                  {driverError(otpError)}
                </Text>
              </View>
            ) : null}

            <View className="flex-col gap-2.5 mt-3 pt-2 border-t border-outline-variant/40">
              <Button
                variant="primary"
                size="lg"
                title={driverCopy('VERIFY & SIGN IN →')}
                onPress={handleVerifyOTP}
                loading={isLoading}
              />

              <Button
                variant="outline"
                size="md"
                title={
                  countdown > 0
                    ? driverCopy('Resend Code ({value0}s)', {
                        value0: countdown,
                      })
                    : driverCopy('Resend Verification Code ↺')
                }
                disabled={countdown > 0 || isLoading}
                onPress={() => handleRequestOTP()}
              />
            </View>
          </Card>
        )}
      </View>
    </ScreenWrapper>
  );
}
