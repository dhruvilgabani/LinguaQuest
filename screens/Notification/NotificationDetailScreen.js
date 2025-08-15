import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const NotificationDetailScreen = ({ navigation, route }) => {
  const { notification } = route.params;

  const getNotificationIcon = (type) => {
    switch (type) {
      case 'general':
        return 'information-circle';
      case 'announcement':
        return 'megaphone';
      case 'warning':
        return 'warning';
      default:
        return 'information-circle';
    }
  };

  const getNotificationColor = (type) => {
    switch (type) {
      case 'general':
        return '#4f46e5'; // Indigo
      case 'announcement':
        return '#059669'; // Emerald
      case 'warning':
        return '#ea580c'; // Orange
      default:
        return '#4f46e5'; // Default indigo
    }
  };

  const formatRelativeTime = (timestamp) => {
    if (!timestamp) return '';
    const date = timestamp.toDate ? timestamp.toDate() : new Date(timestamp);
    if (isNaN(date?.getTime())) return '';
    
    const now = new Date();
    const diffInHours = Math.floor((now - date) / (1000 * 60 * 60));
    
    if (diffInHours < 1) return 'Just now';
    if (diffInHours < 24) return `${diffInHours}h ago`;
    if (diffInHours < 48) return 'Yesterday';
    
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const handleShare = async () => {
    try {
      const message = `${notification?.title ?? 'Notification'}\n\n${notification?.message ?? ''}`;
      await Share.share({ message });
    } catch (e) {
      // ignore
    }
  };

  const color = getNotificationColor(notification?.type);
  const icon = getNotificationIcon(notification?.type);

  return (
    <View style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#ffffff" />
      
      
      <SafeAreaView edges={['top']} style={styles.header}>
        <View style={styles.headerContent}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Ionicons name="arrow-back" size={24} color="#1f2937" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Notification</Text>
          <View style={styles.headerSpacer} />
        </View>
      </SafeAreaView>

      <ScrollView style={styles.scrollContainer} showsVerticalScrollIndicator={false}>
        <View style={styles.content}>
          
          
          <View style={styles.mainCard}>
            
            <View style={styles.topRow}>
              <View style={[styles.iconContainer, { backgroundColor: `${color}15` }]}>
                <Ionicons name={icon} size={24} color={color} />
              </View>
              <View style={styles.typeContainer}>
                <Text style={[styles.typeText, { color }]}>
                  {(notification?.type || 'general').charAt(0).toUpperCase() + (notification?.type || 'general').slice(1)}
                </Text>
                <Text style={styles.timeText}>{formatRelativeTime(notification?.createdAt)}</Text>
              </View>
              {notification?.priority && notification.priority !== 'low' && (
                <View style={[
                  styles.priorityBadge,
                  { backgroundColor: notification.priority === 'high' ? '#fee2e2' : '#fef3c7' }
                ]}>
                  <Text style={[
                    styles.priorityText,
                    { color: notification.priority === 'high' ? '#dc2626' : '#d97706' }
                  ]}>
                    {notification.priority === 'high' ? 'High' : 'Medium'}
                  </Text>
                </View>
              )}
            </View>

            
            <Text style={styles.title}>{notification?.title || 'Notification'}</Text>

            
            {notification?.message && (
              <Text style={styles.message}>{notification.message}</Text>
            )}
          </View>

          
          {notification?.details && notification.details !== notification.message && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Additional Information</Text>
              <Text style={styles.sectionContent}>{notification.details}</Text>
            </View>
          )}

          
          {notification?.actionRequired && (
            <View style={styles.actionCard}>
              <View style={styles.actionHeader}>
                <Ionicons name="alert-circle" size={20} color="#f59e0b" />
                <Text style={styles.actionTitle}>Action Required</Text>
              </View>
              <Text style={styles.actionContent}>{notification.actionRequired}</Text>
            </View>
          )}

          
          {Array.isArray(notification?.steps) && notification.steps.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Steps to Follow</Text>
              <View style={styles.stepsList}>
                {notification.steps.map((step, index) => (
                  <View key={index} style={styles.stepItem}>
                    <View style={[styles.stepNumber, { backgroundColor: color }]}>
                      <Text style={styles.stepNumberText}>{index + 1}</Text>
                    </View>
                    <Text style={styles.stepText}>{step}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          
          {Array.isArray(notification?.tags) && notification.tags.length > 0 && (
            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Related Topics</Text>
              <View style={styles.tagsContainer}>
                {notification.tags.map((tag, index) => (
                  <View key={index} style={styles.tag}>
                    <Text style={styles.tagText}>{tag}</Text>
                  </View>
                ))}
              </View>
            </View>
          )}

          
          {(notification?.sender || notification?.category) && (
            <View style={styles.infoCard}>
              {notification?.sender && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>From:</Text>
                  <Text style={styles.infoValue}>{notification.sender}</Text>
                </View>
              )}
              {notification?.category && (
                <View style={styles.infoRow}>
                  <Text style={styles.infoLabel}>Category:</Text>
                  <Text style={styles.infoValue}>{notification.category}</Text>
                </View>
              )}
            </View>
          )}

        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#f0f9ff',
  },
  header: {
    backgroundColor: '#ffffff',
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
  },
  headerContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  backButton: {
    padding: 4,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1f2937',
  },
  shareButton: {
    padding: 4,
  },
  scrollContainer: {
    flex: 1,
  },
  content: {
    padding: 20,
  },
  mainCard: {
    backgroundColor: '#ffffff',
    borderRadius: 16,
    padding: 24,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconContainer: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  typeContainer: {
    flex: 1,
  },
  typeText: {
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 2,
  },
  timeText: {
    fontSize: 12,
    color: '#6b7280',
  },
  priorityBadge: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  priorityText: {
    fontSize: 11,
    fontWeight: '600',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    color: '#1f2937',
    lineHeight: 28,
    marginBottom: 12,
  },
  message: {
    fontSize: 16,
    lineHeight: 24,
    color: '#4b5563',
  },
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1f2937',
    marginBottom: 12,
  },
  sectionContent: {
    fontSize: 15,
    lineHeight: 22,
    color: '#4b5563',
  },
  actionCard: {
    backgroundColor: '#fffbeb',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    borderLeftWidth: 4,
    borderLeftColor: '#f59e0b',
  },
  actionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
    gap: 8,
  },
  actionTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#92400e',
  },
  actionContent: {
    fontSize: 14,
    lineHeight: 20,
    color: '#78350f',
  },
  stepsList: {
    gap: 16,
  },
  stepItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  stepNumber: {
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  stepNumberText: {
    color: '#ffffff',
    fontSize: 12,
    fontWeight: '700',
  },
  stepText: {
    flex: 1,
    fontSize: 14,
    lineHeight: 20,
    color: '#4b5563',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    backgroundColor: '#f1f5f9',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
  },
  tagText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#64748b',
  },
  infoCard: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 20,
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.04,
    shadowRadius: 4,
    elevation: 2,
    gap: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  infoLabel: {
    fontSize: 14,
    fontWeight: '500',
    color: '#6b7280',
    minWidth: 80,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: '500',
    color: '#1f2937',
    flex: 1,
  },
});

export default NotificationDetailScreen;