import AppVersionInfo from "./AppVersionInfo";

import styles from "./AppDetails.module.css";

export default function AppDetails() {
  return (
    <div className={styles.container}>
      <img src="/logo.png" alt="" />
      <div>
        Rover <AppVersionInfo verbose betaAs="aside" />
        <aside>by tijn</aside>
        <aside>Built on Voyager by Alexander Harding</aside>
      </div>
    </div>
  );
}
