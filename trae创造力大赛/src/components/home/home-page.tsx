import styles from "./home-page.module.css";

export function HomePage() {
  return (
    <main className="wrap">
      <section className={styles.hero} aria-labelledby="hero-title">
        <div>
          <h1 id="hero-title" className={styles.heroTitle}>
            公益成果，不该靠回忆拼出来。
          </h1>
          <p className={styles.lede}>
            <strong>每条公益结论都有出处。</strong>
            益迹把活动记录、参与者反馈和结果数据整理成一份有出处、可核验的公益报告。AI
            只提出候选结论，你决定什么能写进报告。
          </p>
          <div className={styles.ctas}>
            <a href="#/demo" className="btn btn-primary">
              查看完整示例
            </a>
            <a href="#/workspace" className="btn btn-secondary">
              创建本机项目
            </a>
          </div>
          <p className={styles.fine}>示例数据只用于体验。本机项目仅保存在当前浏览器。</p>
        </div>

        <div className={styles.evidenceSheet} aria-label="证据片段示意">
          <span className={styles.sheetTag}>合成示例项目</span>
          <div className={styles.sheetTop}>
            <span className={styles.seal}>✓ 已确认</span>
            <span className={styles.sourceCount}>2 条来源</span>
          </div>
          <p className={styles.concl}>
            完成行前与行后任务的 10 位参与者中，有
            <span className={styles.big}> 8 / 10 </span>
            位能独立完成视频通话。
          </p>
          <svg
            className={styles.thread}
            viewBox="0 0 400 200"
            role="img"
            aria-label="两条来源连接到结论，一条实线已确认，一条虚线待补证"
          >
            <path className={styles.threadOk} d="M40 160 C120 160 150 60 250 60" />
            <path className={styles.threadPending} d="M40 40 C120 40 150 110 250 110" />
            <circle className={styles.nodeOk} cx="40" cy="160" r="5" />
            <circle className={styles.nodePending} cx="40" cy="40" r="5" />
            <circle className={styles.nodeOk} cx="250" cy="60" r="5" />
            <text className={styles.svgLabel} x="58" y="164">
              测量记录 · 样本 10
            </text>
            <text className={styles.svgLabel} x="58" y="44">
              参与者反馈 · 匿名转述
            </text>
          </svg>
          <div className={styles.sources}>
            <div>测量记录 · 样本 10</div>
            <div>参与者反馈 · 匿名转述</div>
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.sectionTight}`} aria-label="使用流程">
        <div className={styles.flow}>
          <div className={styles.flowLine} aria-hidden="true" />
          <div className={styles.step}>
            <span className={styles.stepNum}>01</span>记录活动
          </div>
          <div className={styles.step}>
            <span className={styles.stepNum}>02</span>连上出处
          </div>
          <div className={styles.step}>
            <span className={styles.stepNum}>03</span>确认结论
          </div>
          <div className={styles.step}>
            <span className={styles.stepNum}>04</span>生成报告
          </div>
        </div>
        <div className={styles.values}>
          <div className={styles.valueRow}>
            <p>不是让你写得更快，而是让每一个数字有来处。</p>
            <svg viewBox="0 0 180 48" aria-hidden="true">
              <line className={styles.valueLine} x1="10" y1="24" x2="170" y2="24" />
              <circle className={styles.valueDot} cx="10" cy="24" r="5" />
              <circle className={styles.valueDot} cx="170" cy="24" r="5" />
            </svg>
          </div>
          <div className={styles.valueRow}>
            <p>不是让 AI 替你说，而是把查找、整理和校验放在同一个地方。</p>
            <svg viewBox="0 0 180 48" aria-hidden="true">
              <line className={styles.valueLineMuted} x1="10" y1="24" x2="170" y2="24" />
              <circle className={styles.valueDotOutline} cx="90" cy="24" r="6" />
            </svg>
          </div>
          <div className={styles.valueRow}>
            <p>不是把敏感内容交给模型，而是先留在本机，再决定哪些可以公开。</p>
            <svg viewBox="0 0 180 48" aria-hidden="true">
              <rect className={styles.valueLock} x="70" y="14" width="40" height="30" />
              <path className={styles.valueLock} d="M78 14V8a12 12 0 0 1 24 0v6" />
            </svg>
          </div>
        </div>
      </section>

      <section
        className={`${styles.section} ${styles.sectionTight}`}
        aria-labelledby="report-title"
      >
        <div className={styles.eyebrow}>报告</div>
        <h2 id="report-title" className={styles.sectionTitle}>
          一份对外，一份对内。
        </h2>
        <div className={styles.reportPair} aria-label="报告纸张预览">
          <div className={`${styles.sheet} ${styles.sheetA}`}>
            <h3>公开成果卡</h3>
            <ul>
              <li>问题</li>
              <li>行动</li>
              <li>发生的变化</li>
              <li>参与者声音</li>
            </ul>
          </div>
          <div className={`${styles.sheet} ${styles.sheetB}`}>
            <h3>内部证据报告</h3>
            <ul>
              <li>指标口径</li>
              <li>来源附录</li>
              <li>方法限制</li>
            </ul>
          </div>
        </div>
      </section>

      <div className={styles.trust}>
        <span>原始文件不出本机</span>
        <span>AI 结论必须人工确认</span>
        <span>公开版再次检查授权</span>
        <span>旧报告保留版本</span>
      </div>
    </main>
  );
}
