import IconButton from '@mui/material/IconButton';
import CloseIcon from '@mui/icons-material/Close';

export default function DialogCloseButton({
  onClick,
}: {
  onClick: () => void;
}) {
  return (
    <IconButton
      aria-label="close"
      style={{ position: 'absolute', right: 5, top: 5 }}
      onClick={onClick}
      size="large"
    >
      <CloseIcon />
    </IconButton>
  );
}
