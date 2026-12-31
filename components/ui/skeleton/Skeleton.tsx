import styles from "./Skeleton.module.css";
export default function Skeleton({className=""}:{className?:string}) {
  return <span aria-hidden="true" className={`${styles.block} ${className}`}/>;
}
