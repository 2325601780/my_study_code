import styles from "./app-header.module.css";

type AppHeaderProps = {
  route: string;
};

export function AppHeader({ route }: AppHeaderProps) {
  const isDemo = route === "/demo";
  const isWorkspace = route.startsWith("/workspace");
  const isReport = route.startsWith("/demo/report");

  return (
    <header className={styles.header}>
      <div className={`wrap ${styles.inner}`}>
        <a href="#/" className={styles.brand} aria-label="益迹 ImpactTrace 首页">
          <svg viewBox="0 0 18 18" aria-hidden="true" className={styles.brandMark}>
            <circle cx="4" cy="4" r="3" fill="none" stroke="currentColor" strokeWidth="2" />
            <circle cx="14" cy="14" r="3" fill="currentColor" />
            <path
              d="M4 7C4 11 8 11 11 14"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
          </svg>
          <span>
            益迹 <small>ImpactTrace</small>
          </span>
        </a>

        <nav className={styles.nav} aria-label="产品导航">
          <a href="#/demo" aria-current={isDemo ? "page" : undefined}>
            示例项目
          </a>
          <a href="#/workspace" aria-current={isWorkspace ? "page" : undefined}>
            工作台
          </a>
          <a href="#/demo/report" aria-current={isReport ? "page" : undefined}>
            报告
          </a>
        </nav>

        <span className={styles.localState}>数据保存在本机</span>
        <a href="#/demo" className="btn btn-secondary btn-sm">
          查看示例
        </a>
      </div>
    </header>
  );
}
