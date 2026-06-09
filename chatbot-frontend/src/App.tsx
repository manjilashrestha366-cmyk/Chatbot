import { useState } from 'react';
import Layout from './components/Layout';
import ChatWindow from './components/ChatWindow';
import MessageInput from './components/MessageInput';
import LandingPage from './components/LandingPage';

function App() {
  const [isChatStarted, setIsChatStarted] = useState(false);

  if (!isChatStarted) {
    return <LandingPage onStartChat={() => setIsChatStarted(true)} />;
  }

  return (
    <Layout>
      <ChatWindow />
      <MessageInput />
    </Layout>
  );
}

export default App;
