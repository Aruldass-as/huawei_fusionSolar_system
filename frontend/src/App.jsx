import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Layout from './components/Layout';
import RulesList from './pages/RulesList';
import RuleForm from './pages/RuleForm';

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<RulesList />} />
          <Route path="/rules/new" element={<RuleForm />} />
          <Route path="/rules/:id/edit" element={<RuleForm />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}
