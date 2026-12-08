/**
 * DeleteDataScreen — Spec 12 §Delete data (screen 24b)
 *
 * Copy:
 *   ARE YOU SURE
 *   "Delete tasks, chat and profile from this Mac?"
 *   "Booked sessions are cancelled. Andi is not told why."
 *
 * "Keep my data"      → back to Settings
 * "Delete everything" → clearAllData() then onboarding (00a)
 *
 * No network call; deletes this device only.
 */
import styles from "./DeleteDataScreen.module.css";

interface DeleteDataScreenProps {
  onKeep: () => void;
  onConfirmDelete: () => void;
}

export default function DeleteDataScreen({
  onKeep,
  onConfirmDelete,
}: DeleteDataScreenProps) {
  return (
    <div className={styles.root}>
      <p className={styles.heading}>Are you sure</p>

      <p className={styles.body}>
        Delete tasks, chat and profile from this Mac?
      </p>

      <p className={styles.note}>
        Booked sessions are cancelled. Andi is not told why.
      </p>

      <div className={styles.buttons}>
        <button type="button" className={styles.btnKeep} onClick={onKeep}>
          Keep my data
        </button>
        <button type="button" className={styles.btnDelete} onClick={onConfirmDelete}>
          Delete everything
        </button>
      </div>
    </div>
  );
}
