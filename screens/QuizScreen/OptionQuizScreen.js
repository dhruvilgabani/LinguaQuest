import React from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  StatusBar,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';

const QuizSelectionScreen = ({ navigation }) => {
  const quizTypes = [
    {
      id: 'multiple_choice',
      title: 'Multiple Choice Quiz',
      description: 'Test your vocabulary knowledge with carefully crafted questions and instant feedback',
      icon: 'document-text-outline',
      color: '#3B82F6',
      lightColor: '#EFF6FF',
      route: 'MultipleChoiceQuiz',
      params: { quizType: 'multiple_choice' },
      duration: '8-12 min',
      questions: '10 questions',
      difficulty: 'Beginner to Advanced'
    },
    {
      id: 'pronunciation',
      title: 'Voice Practice Quiz',
      description: 'Improve your pronunciation and speaking confidence with AI-powered speech analysis',
      icon: 'mic-outline',
      color: '#10B981',
      lightColor: '#ECFDF5',
      route: 'PronunciationQuiz',
      params: { quizType: 'pronunciation' },
      duration: '10-15 min',
      questions: '5 exercises',
      difficulty: 'Interactive Practice'
    }
  ];

  const QuizOptionCard = ({ item }) => {
  const handlePressIn = () => {};
  const handlePressOut = () => {};

    return (
      <View style={styles.quizCard}>
        <TouchableOpacity
          style={styles.cardTouchable}
          onPress={() => navigation.navigate(item.route, item.params)}
          onPressIn={handlePressIn}
          onPressOut={handlePressOut}
          activeOpacity={1}
        >
          <View style={styles.cardHeader}>
            <View style={[styles.iconContainer, { backgroundColor: item.lightColor }]}>
              <Ionicons name={item.icon} size={28} color={item.color} />
            </View>
            <View style={styles.headerContent}>
              <Text style={styles.cardTitle}>{item.title}</Text>
              <Text style={styles.cardDescription}>{item.description}</Text>
            </View>
          </View>

          <View style={styles.statsContainer}>
            <View style={styles.statRow}>
              <View style={styles.statItem}>
                <Ionicons name="time-outline" size={16} color="#6B7280" />
                <Text style={styles.statText}>{item.duration}</Text>
              </View>
              <View style={styles.statDivider} />
              <View style={styles.statItem}>
                <Ionicons name="help-circle-outline" size={16} color="#6B7280" />
                <Text style={styles.statText}>{item.questions}</Text>
              </View>
            </View>
            <View style={styles.difficultyBadge}>
              <Text style={[styles.difficultyText, { color: item.color }]}>{item.difficulty}</Text>
            </View>
          </View>

          <View style={styles.actionArea}>
            <View style={[styles.startButton, { backgroundColor: item.color }]}>
              <Text style={styles.startButtonText}>Start Quiz</Text>
              <Ionicons name="arrow-forward" size={16} color="#FFFFFF" />
            </View>
          </View>
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" backgroundColor="#FFFFFF" />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>Quiz Selection</Text>
      </View>

      <ScrollView
        style={styles.scrollContainer}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.quizOptionsContainer}>
          <Text style={styles.sectionTitle}>Available Quiz Types</Text>
          {quizTypes.map((item) => (
            <QuizOptionCard key={item.id} item={item} />
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
};

export default QuizSelectionScreen;

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#6081c7ff',
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.08,
    shadowRadius: 6,
    elevation: 6,
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 22,
    fontWeight: '800',
    color: '#fff',
    letterSpacing: -0.5,
  },

  scrollContainer: {
    flex: 1,
  },
  scrollContent: {
    padding: 24,
    paddingBottom: 40,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 20,
    letterSpacing: -0.2,
  },

  quizOptionsContainer: {
    marginBottom: 32,
  },
  quizCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    marginBottom: 16,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  cardTouchable: {
    borderRadius: 16,
    overflow: 'hidden',
  },

  cardHeader: {
    flexDirection: 'row',
    padding: 24,
    paddingBottom: 20,
  },
  iconContainer: {
    width: 56,
    height: 56,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 16,
  },
  headerContent: {
    flex: 1,
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 6,
    letterSpacing: -0.2,
  },
  cardDescription: {
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    fontWeight: '400',
  },

  statsContainer: {
    paddingHorizontal: 24,
    paddingBottom: 20,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  statItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  statDivider: {
    width: 1,
    height: 12,
    backgroundColor: '#E2E8F0',
    marginHorizontal: 16,
  },
  statText: {
    fontSize: 13,
    color: '#6B7280',
    fontWeight: '500',
  },
  difficultyBadge: {
    alignSelf: 'flex-start',
    backgroundColor: '#F8FAFC',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  difficultyText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 0.3,
  },

  actionArea: {
    paddingHorizontal: 24,
    paddingBottom: 24,
  },
  startButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 24,
    borderRadius: 12,
    gap: 8,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 3,
    elevation: 2,
  },
  startButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
    letterSpacing: 0.2,
  },

  guidelinesSection: {
    marginTop: 8,
  },
  guidelinesCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 16,
    padding: 24,
    shadowColor: '#000000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06,
    shadowRadius: 8,
    elevation: 3,
    borderWidth: 1,
    borderColor: '#F1F5F9',
  },
  guidelinesHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 20,
  },
  guidelinesIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 12,
  },
  guidelinesTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    letterSpacing: -0.1,
  },
  guidelinesList: {
    gap: 14,
  },
  guidelineItem: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  guidelineBullet: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#3B82F6',
    marginTop: 7,
    flexShrink: 0,
  },
  guidelineText: {
    flex: 1,
    fontSize: 14,
    color: '#64748B',
    lineHeight: 20,
    fontWeight: '400',
  },
});