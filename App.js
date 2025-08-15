import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Ionicons } from '@expo/vector-icons';

import HomeScreen from './screens/HomeScreen';
import WelcomeScreen from './screens/WelcomeScreen';
import FlashcardListScreen from './screens/Flashcard/FlashcardListScreen';
import FlashcardDetailScreen from './screens/Flashcard/FlashcardDetailScreen';
import OptionQuizScreen from './screens/QuizScreen/OptionQuizScreen';
import MultipleChoiceScreen from './screens/QuizScreen/MultipleChoiceScreen';
import PronunciationScreen from './screens/QuizScreen/PronunciationScreen';
import ProgressScreen from './screens/ProgressScreen';
import ProfileScreen from './screens/ProfileScreen';
import SignInScreen from './screens/AuthenticationScreen/SignInScreen';
import SignUpScreen from './screens/AuthenticationScreen/SignUpScreen';
import AddWordScreen from './screens/AddWordScreen';
import VoucherExchangeScreen from './screens/Voucher/VoucherExchangeScreen';
import AdminScreen from './screens/Admin/AdminScreen';
import EditProfileScreen from './screens/EditProfileScreen';
import NotificationScreen from './screens/Notification/NotificationScreen';
import NotificationDetailScreen from './screens/Notification/NotificationDetailScreen';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function QuizStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="OptionQuiz" component={OptionQuizScreen} />
      <Stack.Screen name="MultipleChoiceQuiz" component={MultipleChoiceScreen} />
      <Stack.Screen name="PronunciationQuiz" component={PronunciationScreen} />
    </Stack.Navigator>
  );
}

function FlashcardStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="FlashcardList" component={FlashcardListScreen} />
      <Stack.Screen name="FlashcardDetail" component={FlashcardDetailScreen} />
    </Stack.Navigator>
  );
}

function ProfileStack() {
  return (
    <Stack.Navigator screenOptions={{ headerShown: false }}>
      <Stack.Screen name="ProfileMain" component={ProfileScreen} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={({ route }) => ({
        headerShown: false,
        tabBarIcon: ({ focused, color, size }) => {
          let iconName;
          if (route.name === 'Home') iconName = focused ? 'home' : 'home-outline';
          else if (route.name === 'Quiz') iconName = focused ? 'help-circle' : 'help-circle-outline';
          else if (route.name === 'AddWord') iconName = focused ? 'add-circle' : 'add-circle-outline';
          else if (route.name === 'Flashcard') iconName = focused ? 'layers' : 'layers-outline';
          else if (route.name === 'Profile') iconName = focused ? 'person' : 'person-outline';
          return <Ionicons name={iconName} size={size} color={color} />;
        },
        tabBarActiveTintColor: '#3b82f6',
        tabBarInactiveTintColor: '#9ca3af',
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopWidth: 1,
          borderTopColor: '#e5e7eb',
          paddingTop: 8,
          paddingBottom: 20,
          paddingHorizontal: 10,
          height: 85,
          shadowColor: '#000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.1,
          shadowRadius: 4,
          elevation: 5,
          position: 'absolute',
          bottom: 0,
          left: 0,
          right: 0,
        },
        tabBarLabelStyle: {
          fontSize: 11,
          fontWeight: '600',
          marginTop: 2,
          marginBottom: 4,
        },
        tabBarIconStyle: {
          marginTop: 6,
        },
      })}
    >
      <Tab.Screen name="Home" component={HomeScreen} options={{ tabBarLabel: 'Home' }} />
      <Tab.Screen name="Quiz" component={QuizStack} options={{ tabBarLabel: 'Quiz' }} />
      <Tab.Screen name="AddWord" component={AddWordScreen} options={{ tabBarLabel: 'Add Word' }} />
      <Tab.Screen name="Flashcard" component={FlashcardStack} options={{ tabBarLabel: 'Flashcards' }} />
      <Tab.Screen name="Profile" component={ProfileStack} options={{ tabBarLabel: 'Profile' }} />
    </Tab.Navigator>
  );
}

export default function App() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="Welcome" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="Welcome" component={WelcomeScreen} />
        <Stack.Screen name="SignIn" component={SignInScreen} />
        <Stack.Screen name="SignUp" component={SignUpScreen} />
        <Stack.Screen name="Main" component={MainTabs} />
        <Stack.Screen name="Admin" component={AdminScreen} />
        <Stack.Screen name="Progress" component={ProgressScreen} />
        <Stack.Screen name="VoucherExchange" component={VoucherExchangeScreen} />
        <Stack.Screen name="EditProfile" component={EditProfileScreen} />
        <Stack.Screen name="Notification" component={NotificationScreen} />
        <Stack.Screen name="NotificationDetail" component={NotificationDetailScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}