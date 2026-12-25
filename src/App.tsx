import { lazy, Suspense, useEffect, useState } from 'react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MirrorView } from './components/xr/MirrorView';

const Practice = lazy(() => import('./sim/practice/Practice'));
const DissectionModule = lazy(() => import('./sim/dissection/DissectionModule'));
import { LayoutShell, type AppRoute } from './components/LayoutShell';
import { LoginView } from './components/LoginView';
import { AssessmentReportView } from './components/student/AssessmentReportView';
import { ConsultationWorkspace } from './components/student/ConsultationWorkspace';
import { StudentDashboardHome as StudentDashboard } from './components/student/StudentDashboardHome';
import {
  CasesListView,
  PerformanceView,
  ProfileView,
  StudentSimulationsView,
} from './components/student/StudentViews';
import {
  CaseManagementView,
  FacultySettingsView,
  FacultySimulationsView,
  FacultyStudentsView,
} from './components/faculty/FacultyViews';
import { FacultyDashboardHome as FacultyDashboard } from './components/faculty/FacultyDashboardHome';
import {
  ARDemonstrationView,
  Patient3DView,
  VRDemonstrationView,
} from './components/xr/XRViews';
import { getSavedSession, signOutDemo } from './services/authService';
import {
  loadScenarios,
  loadSimulations,
  resetDemoStorage,
  saveScenarios,
  saveSimulation,
} from './services/storageAdapter';
import type { ClinicalScenario, SimulationRecord, User } from './types/domain';

const STUDENT_ONLY_ROUTES: AppRoute[] = ['cases', 'performance', 'profile', 'consultation'];
const FACULTY_ONLY_ROUTES: AppRoute[] = ['case-management', 'students', 'reports', 'settings'];

function entryRoute(): AppRoute {
  switch (window.location.hash) {
    case '#respiratory': return 'surgery-thorax';
    case '#brain': return 'surgery-aneurysm';
    case '#heart': return 'surgery-heart';
    case '#body': return 'surgery-dissection';
    default: return 'dashboard';
  }
}

function AppContent() {
  const [user, setUser] = useState<User | null>(() => getSavedSession());
  const [route, setRoute] = useState<AppRoute>(entryRoute);
  const [scenarios, setScenarios] = useState<ClinicalScenario[]>([]);
  const [simulations, setSimulations] = useState<SimulationRecord[]>([]);
  const [activeSimulationId, setActiveSimulationId] = useState<string | null>(null);
  const [selectedReportId, setSelectedReportId] = useState<string | null>(null);
  const [storageError, setStorageError] = useState<string | null>(null);

  useEffect(() => {
    const scRes = loadScenarios();
    if (scRes.ok) setScenarios(scRes.data);
    else setStorageError(scRes.error);

    const simRes = loadSimulations();
    if (simRes.ok) setSimulations(simRes.data);
    else setStorageError(simRes.error);
  }, []);

  const handleNavigate = (nextRoute: AppRoute) => {
    if (!user) return;
    if (user.role === 'student' && FACULTY_ONLY_ROUTES.includes(nextRoute)) {
      setRoute('dashboard');
      return;
    }
    if (user.role === 'faculty' && STUDENT_ONLY_ROUTES.includes(nextRoute)) {
      setRoute('dashboard');
      return;
    }
    const hash = {'surgery-thorax':'respiratory','surgery-aneurysm':'brain','surgery-heart':'heart','surgery-dissection':'body'}[nextRoute as string];
    if (hash || entryRoute() !== 'dashboard') window.history.replaceState(null,'',window.location.pathname+window.location.search+(hash?'#'+hash:''));
    setRoute(nextRoute);
  };

  const handleSignIn = (signedInUser: User) => {
    setUser(signedInUser);
    setRoute(entryRoute());
    setActiveSimulationId(null);
    setSelectedReportId(null);
  };

  const handleSignOut = () => {
    signOutDemo();
    setUser(null);
    setRoute('dashboard');
    setActiveSimulationId(null);
    setSelectedReportId(null);
  };

  const handleStartOrResume = (scenarioId: string) => {
    if (!user) return;
    const scenario = scenarios.find((s) => s.id === scenarioId);
    if (!scenario) return;

    const existingInProgress = simulations.find(
      (s) => s.studentId === user.id && s.scenarioId === scenarioId && s.status === 'in_progress'
    );

    if (existingInProgress) {
      setActiveSimulationId(existingInProgress.id);
      setRoute('consultation');
      return;
    }

    const newSim: SimulationRecord = {
      id: `sim-${Date.now()}`,
      studentId: user.id,
      studentName: user.name,
      scenarioId: scenario.id,
      scenarioTitle: scenario.title,
      status: 'in_progress',
      startedAt: new Date().toISOString(),
      elapsedSeconds: 0,
      transcript: [
        {
          id: `msg-open-${Date.now()}`,
          sender: 'patient',
          text: scenario.openingStatement,
          timestamp: new Date().toISOString(),
        },
      ],
      disclosedTopics: [],
      examinations: [],
      investigations: [],
    };

    const res = saveSimulation(newSim);
    if (!res.ok) {
      setStorageError(res.error);
      return;
    }

    setSimulations(res.data);
    setActiveSimulationId(newSim.id);
    setRoute('consultation');
  };

  const handleSaveSimulation = (record: SimulationRecord) => {
    const res = saveSimulation(record);
    if (res.ok) {
      setSimulations(res.data);
      return { ok: true };
    }
    return { ok: false, error: res.error };
  };

  const handleCompleteSimulation = (completed: SimulationRecord) => {
    setSelectedReportId(completed.id);
    setActiveSimulationId(null);
    setRoute('report-detail');
  };

  const handleViewReport = (simId: string) => {
    setSelectedReportId(simId);
    setRoute('report-detail');
  };

  const handleSaveScenarios = (updated: ClinicalScenario[]) => {
    const res = saveScenarios(updated);
    if (res.ok) {
      setScenarios(res.data);
      return { ok: true };
    }
    return { ok: false, error: res.error };
  };

  const handleResetDemoData = () => {
    const resetRes = resetDemoStorage();
    if (!resetRes.ok) {
      setStorageError(resetRes.error);
      return;
    }
    const scRes = loadScenarios();
    if (scRes.ok) setScenarios(scRes.data);
    const simRes = loadSimulations();
    if (simRes.ok) setSimulations(simRes.data);
  };

  if (!user) {
    return <LoginView onSignedIn={handleSignIn} />;
  }

  const activeSimulation = activeSimulationId
    ? simulations.find((s) => s.id === activeSimulationId)
    : undefined;
  const activeScenario = activeSimulation
    ? scenarios.find((sc) => sc.id === activeSimulation.scenarioId)
    : undefined;

  const selectedReportSim = selectedReportId
    ? simulations.find((s) => s.id === selectedReportId)
    : undefined;

  return (
    <LayoutShell
      user={user}
      activeRoute={route}
      onNavigate={handleNavigate}
      onSignOut={handleSignOut}
    >
      {storageError && (
        <div role="alert" className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-xs text-rose-800">
          {storageError}
        </div>
      )}

      {/* STUDENT ROUTES */}
      {user.role === 'student' && route === 'dashboard' && (
        <StudentDashboard
          user={user}
          scenarios={scenarios}
          simulations={simulations}
          onStartOrResume={handleStartOrResume}
          onViewReport={handleViewReport}
          onOpenCases={() => handleNavigate('cases')}
        />
      )}

      {user.role === 'student' && route === 'cases' && (
        <CasesListView
          scenarios={scenarios}
          simulations={simulations}
          user={user}
          onStartOrResume={handleStartOrResume}
        />
      )}

      {user.role === 'student' && route === 'simulations' && (
        <StudentSimulationsView
          simulations={simulations}
          user={user}
          onResume={handleStartOrResume}
          onViewReport={handleViewReport}
          onGoToCases={() => handleNavigate('cases')}
        />
      )}

      {user.role === 'student' && route === 'performance' && (
        <PerformanceView
          simulations={simulations}
          user={user}
          onViewReport={handleViewReport}
        />
      )}

      {user.role === 'student' && route === 'profile' && <ProfileView user={user} />}

      {user.role === 'student' && route === 'consultation' && activeSimulation && activeScenario && (
        <ConsultationWorkspace
          scenario={activeScenario}
          initialSimulation={activeSimulation}
          onSaveSimulation={handleSaveSimulation}
          onCompleteSimulation={handleCompleteSimulation}
          onExit={() => handleNavigate('dashboard')}
        />
      )}

      {/* FACULTY ROUTES */}
      {user.role === 'faculty' && route === 'dashboard' && (
        <FacultyDashboard
          user={user}
          scenarios={scenarios}
          simulations={simulations}
          onViewReport={handleViewReport}
          onNavigate={(r) => handleNavigate(r)}
        />
      )}

      {user.role === 'faculty' && route === 'case-management' && (
        <CaseManagementView scenarios={scenarios} onSaveScenarios={handleSaveScenarios} />
      )}

      {user.role === 'faculty' && (route === 'simulations' || route === 'reports') && (
        <FacultySimulationsView
          simulations={simulations}
          scenarios={scenarios}
          onViewReport={handleViewReport}
        />
      )}

      {user.role === 'faculty' && route === 'students' && (
        <FacultyStudentsView simulations={simulations} />
      )}

      {user.role === 'faculty' && route === 'settings' && (
        <FacultySettingsView onResetDemoData={handleResetDemoData} />
      )}

      {/* SHARED REPORT DETAIL */}
      {route === 'report-detail' && selectedReportSim && (
        <AssessmentReportView
          simulation={selectedReportSim}
          onBack={() => handleNavigate('simulations')}
          backLabel={user.role === 'faculty' ? 'Back to Simulations' : 'Back to My Simulations'}
        />
      )}

      {/* XR & SURGERY ROUTES */}
      {route === 'surgery-thorax' && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading respiratory anatomy…</div>}>
          <Practice region="Thorax" navigate={handleNavigate} />
        </Suspense>
      )}
      {route === 'surgery-dissection' && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Dissection Simulator…</div>}>
          <Practice region="Body" navigate={handleNavigate}><DissectionModule onExit={() => handleNavigate('dashboard')} /></Practice>
        </Suspense>
      )}
      {route === 'surgery-heart' && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Heart Surgery…</div>}>
          <Practice region="Heart" navigate={handleNavigate} />
        </Suspense>
      )}
      {route === 'surgery-aneurysm' && (
        <Suspense fallback={<div className="p-6 text-xs text-slate-500">Loading Brain Surgery…</div>}>
          <Practice region="Brain" navigate={handleNavigate} />
        </Suspense>
      )}
      {route === 'xr-3d' && <Patient3DView scenarios={scenarios} />}
      {route === 'xr-mirror' && <MirrorView />}
      {route === 'xr-ar' && <ARDemonstrationView scenarios={scenarios} />}
      {route === 'xr-vr' && <VRDemonstrationView scenarios={scenarios} />}
    </LayoutShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppContent />
    </ErrorBoundary>
  );
}
