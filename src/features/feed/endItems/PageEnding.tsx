import styles from "./PageEnding.module.css";

export default function PageEnding({ page }: { page: number }) {
  return <div className={styles.container}>Page {page}</div>;
}
