import { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import ListItemText from '@mui/material/ListItemText';
import Fab from '@mui/material/Fab';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogTitle from '@mui/material/DialogTitle';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogActions from '@mui/material/DialogActions';
import Link from '@mui/material/Link';
import MoreIcon from '@mui/icons-material/MoreVert';
import AboutIcon from '@mui/icons-material/Info';
import DialogCloseButton from './DialogCloseButton';
import { sendMessageToHost } from './host';
import './extension-ui.css';

export type MainMenuItem = {
  id: string;
  icon?: ReactNode;
  name: string;
  action: () => void;
};

const SOURCE_LINK = 'https://github.com/tagspaces/tagspaces-extensions';

function openLinkExternally(link: string) {
  sendMessageToHost({ command: 'openLinkExternally', link });
}

/**
 * Floating action button opening the extension menu. An "About" item, whose
 * dialog links to `helpLink`, is always appended. Picking an item closes the menu.
 */
export default function MainMenu({
  menuItems,
  helpLink,
}: {
  menuItems: MainMenuItem[];
  helpLink: string;
}) {
  const { t } = useTranslation();
  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [isAboutOpen, setAboutOpen] = useState(false);

  const items: MainMenuItem[] = [
    ...menuItems,
    {
      id: 'about',
      icon: <AboutIcon />,
      name: t('about'),
      action: () => setAboutOpen(true),
    },
  ];

  return (
    <>
      <Menu
        id="mainMenuId"
        anchorEl={anchorEl}
        anchorOrigin={{ vertical: 'top', horizontal: 'left' }}
        transformOrigin={{ vertical: 'bottom', horizontal: 'center' }}
        open={Boolean(anchorEl)}
        onClose={() => setAnchorEl(null)}
      >
        {items.map((item) => (
          <MenuItem
            key={item.id}
            data-tid={item.id + 'TID'}
            onClick={() => {
              setAnchorEl(null);
              item.action();
            }}
          >
            <ListItemIcon>{item.icon}</ListItemIcon>
            <ListItemText>{item.name}</ListItemText>
          </MenuItem>
        ))}
      </Menu>
      <Fab
        id="extFabMenu"
        data-tid="mainMenuTID"
        color="primary"
        aria-label="open extension menu"
        style={{
          position: 'absolute',
          right: 20,
          bottom: 20,
          width: 50,
          height: 50,
        }}
        onClick={(event) => setAnchorEl(event.currentTarget)}
      >
        <MoreIcon />
      </Fab>
      <Dialog
        open={isAboutOpen}
        onClose={() => setAboutOpen(false)}
        aria-labelledby="about-dialog-title"
      >
        <DialogTitle id="about-dialog-title">
          {t('aboutTitle')}
          <DialogCloseButton onClick={() => setAboutOpen(false)} />
        </DialogTitle>
        <DialogContent>
          <DialogContentText>
            This extension is licensed under the permissive MIT license. The
            source code can be found in this git repository{' '}
            <Link
              href={SOURCE_LINK}
              onClick={(event) => {
                event.preventDefault();
                openLinkExternally(SOURCE_LINK);
              }}
            >
              github.com/tagspaces/tagspaces-extensions
            </Link>
            .
          </DialogContentText>
        </DialogContent>
        <DialogActions style={{ justifyContent: 'space-between' }}>
          <Button
            color="primary"
            variant="outlined"
            onClick={() => openLinkExternally(helpLink)}
          >
            {t('help')}
          </Button>
          <Button
            color="primary"
            variant="contained"
            onClick={() => setAboutOpen(false)}
          >
            {t('ok')}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
