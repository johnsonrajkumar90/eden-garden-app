// Chats need an account: signed-out people see a sign-in card instead of the chat.
import React, { ReactNode } from 'react';
import { View } from 'react-native';
import { useSession } from '../core/state';
import { Brand } from '../theme';
import { Nav } from '../nav';
import { BackBar, GradButton, Icon, LinkButton, Txt, st } from './kit';

export function LoginGate({ title = 'Chat', what = 'chat', children }: { title?: string; what?: string; children: ReactNode }) {
  const session = useSession();
  if (session?.user) return <>{children}</>;
  return (
    <View style={{ flex: 1 }}>
      <BackBar title={title} onBack={Nav.back} />
      <View style={{ flex: 1, padding: 20, justifyContent: 'center' }}>
        <View style={[st.card8, { padding: 22, alignItems: 'center' }]}>
          <View style={{ width: 64, height: 64, borderRadius: 20, backgroundColor: '#FFEDEE', alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="lock-outline" size={32} color="#E12435" />
          </View>
          <Txt k="titleLarge" bold center style={{ marginTop: 14 }}>Sign in to {what}</Txt>
          <Txt k="bodyMedium" color={Brand.Muted} center style={{ marginTop: 6 }}>Chats are only for signed-in travellers, so hosts know who they are talking to and your messages stay in your account.</Txt>
          <GradButton label="Sign in" icon="login" onPress={() => Nav.navigate('login')} style={{ alignSelf: 'stretch', marginTop: 18 }} />
          <LinkButton text="New here? Create an account" onPress={() => Nav.navigate('signup')} />
        </View>
      </View>
    </View>
  );
}
