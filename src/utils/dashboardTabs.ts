// 내정보 '바로가기' 칸 (컴퓨터 LoginSection · 휴대폰 MobileHome 이 같이 씀, localStorage 'dashboard_tabs')
// - 처음엔 학습센터가 켜져 있음
// - 예전에 저장한 사람도 학습센터가 한 번은 켜지고, 그 뒤에 끄면 그대로 꺼져 있음
export const DEFAULT_DASHBOARD_TABS = ['study', 'doc', 'edu', 'realestate', 'travel', 'stock'];

export function loadDashboardTabs(): string[] {
  try {
    const saved = localStorage.getItem('dashboard_tabs');
    if (!saved) return DEFAULT_DASHBOARD_TABS;
    let tabs: string[] = JSON.parse(saved);
    if (!localStorage.getItem('dashboard_tabs_study')) {
      localStorage.setItem('dashboard_tabs_study', '1');
      if (!tabs.includes('study')) {
        tabs = ['study', ...tabs].slice(0, 9);
        localStorage.setItem('dashboard_tabs', JSON.stringify(tabs));
      }
    }
    return tabs;
  } catch {
    return DEFAULT_DASHBOARD_TABS;
  }
}
