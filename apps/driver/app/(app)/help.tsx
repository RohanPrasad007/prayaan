import {
  driverStatus,
  driverLabel,
  driverLocale,
  driverError,
  driverCopy,
  useAppLanguage,
} from '@/src/i18n/copy';

import { Text, TextInput } from '@/src/i18n/NativeText';

import { APP_CONFIG } from '@/src/constants/config';
import React, { useState, useCallback, useEffect, useMemo } from 'react';
import {
  View,
  ScrollView,
  TouchableOpacity,
  Alert,
  Linking,
} from 'react-native';
import { useRouter, useLocalSearchParams } from 'expo-router';
import {
  PhoneCall,
  PhoneOff,
  Building2,
  UserCheck,
  Search,
  ChevronDown,
  ChevronUp,
  ShieldAlert,
  Clock,
  Info,
} from 'lucide-react-native';
import {
  ScreenWrapper,
  Header,
  Card,
  Badge,
  Button,
  LoadingIndicator,
  ErrorState,
} from '@/src/components';
import { helpRepository } from '@/src/repositories';
import { loadHelpContent } from '@/src/services/loadHelpContent';
import { useAuthStore } from '@/src/stores/useAuthStore';
import type {
  HelpTopic,
  HelpTopicCategory,
  SupportContact,
  SupportRequest,
} from '@/src/models';

type FilterCategory = 'ALL' | HelpTopicCategory;

const CATEGORY_TABS: { key: FilterCategory; label: string }[] = [
  { key: 'ALL', label: 'All Topics' },
  { key: 'trip_lifecycle', label: 'Trips & OTP' },
  { key: 'checklists_weighbridge', label: 'Checklists' },
  { key: 'eway_bill', label: 'E-Way Bill' },
  { key: 'offline_sync', label: 'Offline Sync' },
  { key: 'breakdown_sos', label: 'Breakdown' },
  { key: 'kyc_account', label: 'KYC & Account' },
];

export default function HelpScreen() {
  const appLanguage = useAppLanguage();

  const router = useRouter();
  const { tripId: contextTripId } = useLocalSearchParams<{ tripId?: string }>();
  const driver = useAuthStore((s) => s.driver);

  const [topics, setTopics] = useState<HelpTopic[]>([]);
  const [contacts, setContacts] = useState<SupportContact[]>([]);
  const [requests, setRequests] = useState<SupportRequest[]>([]);
  const [requestError, setRequestError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  // Search & Filtering
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedCategory, setSelectedCategory] =
    useState<FilterCategory>('ALL');
  const [expandedTopicId, setExpandedTopicId] = useState<string | null>(
    'top-otp-01',
  );

  // Support Request Form State
  const [isFormOpen, setIsFormOpen] = useState<boolean>(false);
  const [requestCategory, setRequestCategory] = useState<string>('general');
  const [subject, setSubject] = useState<string>('');
  const [description, setDescription] = useState<string>('');
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [showHistory, setShowHistory] = useState<boolean>(false);

  const driverId = driver?.driverId ?? null;
  const loadHelpData = useCallback(async () => {
    const sameDriver = () =>
      useAuthStore.getState().driver?.driverId === driverId;
    try {
      const content = await loadHelpContent(helpRepository);
      if (!sameDriver()) return;
      setTopics(content.topics);
      setContacts(content.contacts);
      setRequests(content.requests);
      setRequestError(content.requestError);
      setError(null);
    } catch (err: any) {
      if (sameDriver())
        setError(err?.message || 'Failed to load operational help data.');
    } finally {
      if (sameDriver()) setIsLoading(false);
    }
  }, [driverId]);

  useEffect(() => {
    let active = true;
    void Promise.resolve().then(() => {
      if (!active) return;
      setRequests([]);
      setRequestError(null);
      setIsLoading(true);
      void loadHelpData();
    });
    return () => {
      active = false;
    };
  }, [loadHelpData]);

  const handleRetryLoad = () => {
    setIsLoading(true);
    setError(null);
    void loadHelpData();
  };

  // Filtered topics based on search and category tab
  const filteredTopics = useMemo(() => {
    return topics.filter((t) => {
      const matchesCategory =
        selectedCategory === 'ALL' || t.category === selectedCategory;
      const q = searchQuery.trim().toLowerCase();
      const matchesQuery =
        !q ||
        driverLabel(t.title, appLanguage).toLowerCase().includes(q) ||
        driverLabel(t.summary, appLanguage).toLowerCase().includes(q) ||
        t.details.some((d) =>
          driverLabel(d, appLanguage).toLowerCase().includes(q),
        );
      return matchesCategory && matchesQuery;
    });
  }, [topics, selectedCategory, searchQuery, appLanguage]);

  const handleDialContact = (contact: SupportContact) => {
    if (!contact.isConfigured || !contact.phoneNumber) {
      Alert.alert(
        driverCopy('Contact Unavailable'),
        contact.unavailableReason ||
          'This contact channel has not been configured by the platform or fleet operator. No unverified numbers are provided.',
      );
      return;
    }

    Alert.alert(
      driverCopy('Call {value0}?', { value0: contact.title }),
      driverCopy('Dial verified number {value0} for {value1}?', {
        value0: contact.phoneNumber,
        value1: contact.contactPerson || contact.subtitle,
      }),
      [
        { text: driverCopy('Cancel'), style: 'cancel' },
        {
          text: driverCopy('Call Now'),
          onPress: () => {
            const url = `tel:${contact.phoneNumber}`;
            Linking.canOpenURL(url)
              .then((supported) => {
                if (supported) {
                  Linking.openURL(url);
                } else {
                  Alert.alert(
                    driverCopy('Dialing Unsupported'),
                    driverCopy(
                      'Cannot initiate phone call to {value0} on this device.',
                      { value0: contact.phoneNumber },
                    ),
                  );
                }
              })
              .catch(() => {
                Alert.alert(
                  driverCopy('Dialing Error'),
                  driverCopy('Unable to launch phone dialer.'),
                );
              });
          },
        },
      ],
    );
  };

  const handleSubmitRequest = async () => {
    if (subject.trim().length < 5) {
      Alert.alert(
        driverCopy('Inquiry Subject Required'),
        driverCopy(
          'Please provide an inquiry subject with at least 5 characters.',
        ),
      );
      return;
    }
    if (description.trim().length < 10) {
      Alert.alert(
        driverCopy('Description Required'),
        driverCopy(
          'Please describe your inquiry or issue in at least 10 characters.',
        ),
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await helpRepository.submitSupportRequest({
        driverId: driver?.driverId || '',
        category: requestCategory,
        subject: subject.trim(),
        description: description.trim(),
      });

      if (res.success && res.data) {
        Alert.alert(
          driverCopy('Request Received by {value0}', {
            value0: APP_CONFIG.BRAND_NAME,
          }),
          driverCopy(
            '{value0} stored inquiry {value1}. OPEN means received, not reviewed by dispatch. For urgent help, use a configured contact or emergency channel.',
            { value0: APP_CONFIG.BRAND_NAME, value1: res.data.requestId },
          ),
        );
        setSubject('');
        setDescription('');
        setIsFormOpen(false);
        setRequests((current) => [
          res.data,
          ...current.filter((item) => item.requestId !== res.data.requestId),
        ]);
        setRequestError(null);
        setShowHistory(true);
        // Refresh confirmed account-scoped history; keep the confirmed entry if the read fails.
        const updatedReqs = await helpRepository.getSupportRequests();
        if (updatedReqs.success && updatedReqs.data) {
          setRequests(updatedReqs.data);
          setRequestError(null);
        } else if (!updatedReqs.success) {
          setRequestError(updatedReqs.error.message);
          Alert.alert(
            driverCopy('History Unavailable'),
            driverError(updatedReqs.error),
          );
        }
      } else {
        const errorMsg = !res.success
          ? res.error.message
          : 'Could not submit request.';
        Alert.alert(driverCopy('Submission Failed'), driverError(errorMsg));
      }
    } catch (err: any) {
      Alert.alert(
        driverCopy('Error'),
        driverError(err?.message || 'Failed to persist support inquiry.'),
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Help & Support')}
            statusBadge={driverCopy('LOADING')}
            showBack
            onBack={() => router.back()}
          />
        }
      >
        <View className="flex-1 justify-center items-center p-6">
          <LoadingIndicator
            label={driverCopy('Loading operational help center...')}
          />
        </View>
      </ScreenWrapper>
    );
  }

  if (error) {
    return (
      <ScreenWrapper
        header={
          <Header
            title={driverCopy('Help & Support')}
            statusBadge={driverCopy('ERROR')}
            showBack
            onBack={() => router.back()}
          />
        }
        scrollable
      >
        <ErrorState
          title={driverCopy('Help Center Unavailable')}
          message={driverError(error)}
          code="ERR_HELP_CENTER_LOAD"
          onRetry={handleRetryLoad}
        />
      </ScreenWrapper>
    );
  }

  return (
    <ScreenWrapper
      header={
        <Header
          title={driverCopy('Help & Fleet Support')}
          subtitle={driverCopy('Corridor Operational Guidance')}
          statusBadge={driverCopy('HELP & SUPPORT')}
          showBack
          onBack={() => router.back()}
        />
      }
      scrollable
    >
      <View className="flex-col gap-3.5 pb-8">
        {/* 1. Truth in Reporting Notice */}
        <View className="bg-surface-subtle p-3.5 rounded border border-outline flex-col gap-1.5">
          <View className="flex-row items-center gap-1.5">
            <Info size={14} color="#165B33" />
            <Text className="text-xs font-mono-bold text-primary uppercase">
              {driverCopy('Truth in Reporting & Support Boundaries')}
            </Text>
          </View>
          <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
            {driverCopy(
              'This in-cab help center uses local guidance. The emergency screen can open the phone dialer for 112 or 1033 and, in connected mode, record an urgent alert in the fleet {value0} inbox. A recorded alert does not confirm anyone has seen it.',
              { value0: APP_CONFIG.BRAND_NAME },
            )}
          </Text>
        </View>

        {/* 2. Operational & Emergency Quick Escalations */}
        <Card
          subtitle={driverCopy('HIGHWAY EXCEPTIONS')}
          title={driverCopy('Immediate Escalation Channels')}
        >
          <View className="flex-col gap-2">
            <View className="flex-row gap-2">
              <Button
                variant="outline"
                size="sm"
                title={driverCopy('REPORT BREAKDOWN →')}
                onPress={() => router.push('/(app)/incident/report')}
                className="flex-1"
              />
              <Button
                variant="destructive"
                size="sm"
                title={driverCopy('EMERGENCY SOS →')}
                onPress={() => router.push('/(app)/sos')}
                className="flex-1"
              />
            </View>
            <Text className="text-[10px] font-work text-on-surface-variant">
              {driverCopy(
                'Use Incident Report for vehicle punctures or mechanical faults. In an immediate emergency, call 112. You can separately send a  {value0} fleet alert from the emergency screen.',
                { value0: APP_CONFIG.BRAND_NAME },
              )}
            </Text>
          </View>
        </Card>

        {/* 3. Verified In-Cab Contacts & Channels */}
        <Card
          subtitle={driverCopy('VERIFIED DISPATCH CONTACTS')}
          title={driverCopy('Operational Communications')}
        >
          <View className="flex-col gap-2.5">
            {contacts.map((contact) => {
              const isConfigured = contact.isConfigured;

              return (
                <View
                  key={contact.channelId}
                  className={`p-3 rounded border flex-col gap-2 ${
                    isConfigured
                      ? 'bg-surface-bright border-outline-variant'
                      : 'bg-surface-subtle/70 border-outline/60'
                  }`}
                >
                  <View className="flex-row items-start justify-between">
                    <View className="flex-1 pr-2">
                      <View className="flex-row items-center gap-1.5">
                        {contact.type === 'fleet_operator' ? (
                          <Building2 size={13} color="#165B33" />
                        ) : contact.type === 'emergency_sos' ? (
                          <ShieldAlert size={13} color="#991B1B" />
                        ) : (
                          <UserCheck size={13} color="#15803D" />
                        )}
                        <Text className="text-xs font-space-bold text-on-surface">
                          {driverLabel(contact.title)}
                        </Text>
                      </View>
                      <Text
                        className="text-[11px] font-mono text-primary mt-0.5"
                        numberOfLines={1}
                      >
                        {contact.contactPerson
                          ? driverCopy('{value0} • {value1}', {
                              value0: contact.contactPerson,
                              value1: contact.subtitle,
                            })
                          : contact.subtitle}
                      </Text>
                    </View>

                    {contact.badgeLabel && (
                      <Badge
                        label={contact.badgeLabel}
                        variant={
                          isConfigured
                            ? contact.type === 'emergency_sos'
                              ? 'blocked'
                              : 'confirmed'
                            : 'neutral'
                        }
                        size="sm"
                      />
                    )}
                  </View>

                  {/* Contact State or Number */}
                  {isConfigured && contact.phoneNumber ? (
                    <View className="flex-row items-center justify-between pt-1 border-t border-outline-variant/30">
                      <Text className="text-xs font-mono-bold text-on-surface">
                        {contact.phoneNumber}
                      </Text>
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() => handleDialContact(contact)}
                        className="py-1 px-2.5 rounded bg-primary flex-row items-center gap-1"
                      >
                        <PhoneCall size={11} color="#FFFFFF" />
                        <Text className="text-[10px] font-mono-bold text-white uppercase">
                          {driverCopy('DIAL CONTACT')}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  ) : contact.actionRoute ? (
                    <View className="pt-1 border-t border-outline-variant/30">
                      <Button
                        variant="outline"
                        size="sm"
                        title={driverCopy('OPEN EMERGENCY PROTOCOL →')}
                        onPress={() => router.push(contact.actionRoute as any)}
                      />
                    </View>
                  ) : (
                    <View className="pt-1.5 border-t border-outline-variant/30 flex-row items-center gap-1.5">
                      <PhoneOff size={12} color="#7A9184" />
                      <Text className="text-[11px] font-work text-outline flex-1">
                        {contact.unavailableReason ||
                          driverCopy('Contact channel unavailable')}
                      </Text>
                      <View className="px-2 py-0.5 rounded bg-surface-container border border-outline/40">
                        <Text className="text-[9px] font-mono-bold text-outline uppercase">
                          {driverCopy('UNAVAILABLE')}
                        </Text>
                      </View>
                    </View>
                  )}
                </View>
              );
            })}
          </View>
        </Card>

        {contextTripId && (
          <View>
            <Text>
              {driverCopy(
                'Selected trip: {value0}. A booked stop is not live GPS.',
                { value0: contextTripId },
              )}
            </Text>
            <Button
              title={driverCopy('Check current stop')}
              onPress={() =>
                router.push({
                  pathname: '/(app)/trip/navigation',
                  params: { tripId: contextTripId },
                })
              }
            />
          </View>
        )}
        {/* 4. Categorized Operational Guidance FAQs */}
        <Card
          subtitle={driverCopy('CORRIDOR PLAYBOOKS')}
          title={driverCopy('Operational Reference Guides')}
        >
          <View className="flex-col gap-3">
            {/* Search Input */}
            <View className="min-h-[48px] flex-row items-center bg-surface-low border border-outline-variant rounded-xl px-3">
              <Search size={16} color="#7A9184" />
              <TextInput
                value={searchQuery}
                onChangeText={setSearchQuery}
                placeholder={driverCopy(
                  'Search procedures (e.g. OTP, Tare, E-Way Bill)...',
                )}
                placeholderTextColor="#7A9184"
                className="flex-1 ml-2.5 text-xs font-work text-on-surface py-2"
              />
              {searchQuery.length > 0 && (
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setSearchQuery('')}
                  hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  className="min-w-[48px] min-h-[48px] items-center justify-center"
                >
                  <Text className="text-[10px] font-mono-bold text-primary">
                    {driverCopy('CLEAR')}
                  </Text>
                </TouchableOpacity>
              )}
            </View>

            {/* Category Filter Chips */}
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              className="flex-row gap-1.5"
            >
              {CATEGORY_TABS.map((tab) => {
                const isSelected = selectedCategory === tab.key;
                return (
                  <TouchableOpacity
                    key={tab.key}
                    activeOpacity={0.7}
                    onPress={() => setSelectedCategory(tab.key)}
                    className={`px-2.5 py-1 rounded border mr-1.5 ${
                      isSelected
                        ? 'bg-primary border-primary'
                        : 'bg-surface-bright border-outline-variant'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-mono-bold uppercase ${
                        isSelected
                          ? 'text-on-primary'
                          : 'text-on-surface-variant'
                      }`}
                    >
                      {driverLabel(tab.label)}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>

            {/* Topics Accordion List */}
            {filteredTopics.length > 0 ? (
              <View className="flex-col gap-2 pt-1">
                {filteredTopics.map((topic) => {
                  const isExpanded = expandedTopicId === topic.id;

                  return (
                    <View
                      key={topic.id}
                      className="border border-outline-variant rounded bg-surface-bright overflow-hidden"
                    >
                      {/* Topic Header Toggle */}
                      <TouchableOpacity
                        activeOpacity={0.7}
                        onPress={() =>
                          setExpandedTopicId(isExpanded ? null : topic.id)
                        }
                        className="p-3 flex-row items-center justify-between"
                      >
                        <View className="flex-1 pr-2">
                          <Badge
                            label={driverLabel(topic.categoryLabel)}
                            variant="neutral"
                            size="sm"
                          />
                          <Text className="text-xs font-space-bold text-on-surface mt-1">
                            {driverLabel(topic.title)}
                          </Text>
                          <Text
                            className="text-[11px] font-work text-on-surface-variant mt-0.5"
                            numberOfLines={isExpanded ? undefined : 1}
                          >
                            {driverLabel(topic.summary)}
                          </Text>
                        </View>
                        {isExpanded ? (
                          <ChevronUp size={16} color="#165B33" />
                        ) : (
                          <ChevronDown size={16} color="#7A9184" />
                        )}
                      </TouchableOpacity>

                      {/* Topic Expanded Details */}
                      {isExpanded && (
                        <View className="px-3 pb-3 pt-1 border-t border-outline-variant/30 flex-col gap-2 bg-surface-subtle/30">
                          <View className="flex-col gap-1.5">
                            {topic.details.map((step, idx) => (
                              <View
                                key={idx}
                                className="flex-row items-start gap-1.5"
                              >
                                <Text className="text-xs font-mono-bold text-primary">
                                  •
                                </Text>
                                <Text className="text-xs font-work text-on-surface flex-1 leading-relaxed">
                                  {driverLabel(step)}
                                </Text>
                              </View>
                            ))}
                          </View>

                          {topic.relatedRoute && (
                            <View className="pt-2">
                              <Button
                                variant="outline"
                                size="sm"
                                title={
                                  driverLabel(topic.relatedRouteLabel ?? '') ||
                                  driverCopy('OPEN RELATED MODULE →')
                                }
                                onPress={() =>
                                  router.push(topic.relatedRoute as any)
                                }
                              />
                            </View>
                          )}
                        </View>
                      )}
                    </View>
                  );
                })}
              </View>
            ) : (
              <View className="p-4 items-center justify-center bg-surface-subtle rounded border border-outline">
                <Text className="text-xs font-space-bold text-on-surface">
                  {driverCopy('No matching guidance topics')}
                </Text>
                <Text className="text-[11px] font-work text-on-surface-variant text-center mt-1">
                  {driverCopy(
                    'Try adjusting your search keywords or select All Topics.',
                  )}
                </Text>
              </View>
            )}
          </View>
        </Card>

        {/* 5. In-Cab Support Request Logger */}
        <Card
          subtitle={driverCopy('UNRESOLVED ISSUES')}
          title={driverCopy('In-Cab Assistance Request')}
        >
          <View className="flex-col gap-2.5">
            <Text className="text-xs font-work text-on-surface-variant leading-relaxed">
              {driverCopy(
                'Cannot find an answer in the reference guides? Log a structured assistance request directly in your in-cab record.',
              )}
            </Text>

            {!isFormOpen ? (
              <Button
                variant="primary"
                size="md"
                title={driverCopy('LOG ASSISTANCE REQUEST →')}
                onPress={() => setIsFormOpen(true)}
              />
            ) : (
              <View className="p-3.5 bg-surface-lowest rounded-xl border border-primary/30 flex-col gap-3">
                <View className="flex-row items-center justify-between border-b border-outline-variant/40 pb-2">
                  <Text className="text-xs font-space-bold text-primary">
                    {driverCopy('New In-Cab Request')}
                  </Text>
                  <TouchableOpacity
                    activeOpacity={0.7}
                    onPress={() => setIsFormOpen(false)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                    className="min-w-[48px] min-h-[48px] items-end justify-center"
                  >
                    <Text className="text-xs font-mono-bold text-on-surface-variant">
                      {driverCopy('CANCEL')}
                    </Text>
                  </TouchableOpacity>
                </View>

                {/* Category Selection */}
                <View className="flex-col gap-1">
                  <Text className="text-[10px] font-mono text-outline uppercase">
                    {driverCopy('CATEGORY')}
                  </Text>
                  <View className="flex-row gap-1.5 flex-wrap">
                    {[
                      'general',
                      'breakdown',
                      'weighbridge',
                      'documentation',
                    ].map((cat) => {
                      const isSel = requestCategory === cat;
                      return (
                        <TouchableOpacity
                          key={cat}
                          activeOpacity={0.7}
                          onPress={() => setRequestCategory(cat)}
                          className={`px-2 py-1 rounded border ${
                            isSel
                              ? 'bg-primary border-primary'
                              : 'bg-surface-subtle border-outline-variant'
                          }`}
                        >
                          <Text
                            className={`text-[10px] font-mono-bold uppercase ${
                              isSel
                                ? 'text-on-primary'
                                : 'text-on-surface-variant'
                            }`}
                          >
                            {cat}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>

                {/* Subject */}
                <View className="flex-col gap-1">
                  <Text className="text-[10px] font-mono text-outline uppercase">
                    {driverCopy('SUBJECT')}
                  </Text>
                  <TextInput
                    value={subject}
                    onChangeText={setSubject}
                    placeholder={driverCopy(
                      'Brief summary (e.g. Weighbridge slip mismatch)',
                    )}
                    placeholderTextColor="#7A9184"
                    className="border border-outline-variant rounded p-2 text-xs font-work text-on-surface bg-surface-subtle"
                  />
                </View>

                {/* Description */}
                <View className="flex-col gap-1">
                  <Text className="text-[10px] font-mono text-outline uppercase">
                    {driverCopy('DESCRIPTION')}
                  </Text>
                  <TextInput
                    value={description}
                    onChangeText={setDescription}
                    placeholder={driverCopy(
                      'Detail the issue, location, or consignment context...',
                    )}
                    placeholderTextColor="#7A9184"
                    multiline
                    numberOfLines={3}
                    textAlignVertical="top"
                    className="border border-outline-variant rounded p-2 text-xs font-work text-on-surface bg-surface-subtle min-h-[60px]"
                  />
                </View>

                {/* Connected submission boundary */}
                <View className="p-2 bg-surface-subtle rounded border border-outline/50 flex-row items-center gap-1.5">
                  <Clock size={12} color="#B45309" />
                  <Text className="text-[10px] font-work text-on-surface-variant flex-1">
                    {driverCopy(
                      'Requires an internet connection. {value0}  confirms the request only after the server stores it. For urgent help, use a configured phone contact or emergency channel.',
                      { value0: APP_CONFIG.BRAND_NAME },
                    )}
                  </Text>
                </View>

                <Button
                  variant="primary"
                  size="md"
                  title={driverCopy('SEND SUPPORT REQUEST')}
                  loading={isSubmitting}
                  disabled={isSubmitting}
                  onPress={handleSubmitRequest}
                />
              </View>
            )}

            {requestError && (
              <View className="p-2 bg-surface-subtle rounded border border-outline/50">
                <Text className="text-[10px] font-work text-on-surface-variant">
                  {driverCopy('Support history unavailable: {value0}', {
                    value0: requestError,
                  })}
                </Text>
                <Button
                  variant="outline"
                  size="sm"
                  title={driverCopy('RETRY HISTORY')}
                  onPress={handleRetryLoad}
                />
              </View>
            )}
            {/* Connected request history */}
            {requests.length > 0 && (
              <View className="pt-2 border-t border-outline-variant/30 flex-col gap-2">
                <TouchableOpacity
                  activeOpacity={0.7}
                  onPress={() => setShowHistory(!showHistory)}
                  className="flex-row items-center justify-between py-1"
                >
                  <Text className="text-xs font-mono-bold text-primary">
                    {driverCopy('{value0} SUPPORT REQUESTS ({value1})', {
                      value0: APP_CONFIG.BRAND_NAME,
                      value1: requests.length,
                    })}
                  </Text>
                  <Text className="text-[10px] font-mono text-outline">
                    {showHistory ? driverCopy('HIDE ▲') : driverCopy('VIEW ▼')}
                  </Text>
                </TouchableOpacity>

                {showHistory && (
                  <View className="flex-col gap-2 pt-1">
                    {requests.map((req) => (
                      <View
                        key={req.requestId}
                        className="p-2.5 bg-surface-bright rounded border border-outline-variant flex-col gap-1"
                      >
                        <View className="flex-row items-center justify-between">
                          <Text className="text-xs font-space-bold text-on-surface">
                            {req.subject}
                          </Text>
                          <Badge
                            label={
                              req.status ||
                              driverCopy('{value0} RECEIVED', {
                                value0: APP_CONFIG.BRAND_NAME,
                              })
                            }
                            variant="pending"
                            size="sm"
                          />
                        </View>
                        <Text className="text-[11px] font-work text-on-surface-variant">
                          {req.description}
                        </Text>
                        <View className="flex-row items-center justify-between pt-1 border-t border-outline-variant/20 mt-1">
                          <Text className="text-[9px] font-mono text-outline">
                            {driverCopy('REF: {value0} • {value1}', {
                              value0: req.requestId,
                              value1: driverStatus(req.category.toUpperCase()),
                            })}
                          </Text>
                          <Text className="text-[9px] font-mono text-outline">
                            {new Date(req.createdAt).toLocaleDateString(
                              driverLocale(),
                              {
                                day: 'numeric',
                                month: 'short',
                                hour: '2-digit',
                                minute: '2-digit',
                              },
                            )}
                          </Text>
                        </View>
                      </View>
                    ))}
                  </View>
                )}
              </View>
            )}
          </View>
        </Card>
      </View>
    </ScreenWrapper>
  );
}
