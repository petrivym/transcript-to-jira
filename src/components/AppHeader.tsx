import DarkModeIcon from '@mui/icons-material/DarkMode'
import LightModeIcon from '@mui/icons-material/LightMode'
import { AppBar, Container, IconButton, Toolbar, Tooltip, Typography } from '@eleks-ui/components'
import { useEleksUITheme } from '@eleks-ui/theme'

export function AppHeader() {
  const { mode, toggleTheme } = useEleksUITheme()
  const nextModeLabel = mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'

  return (
    <AppBar position="sticky" color="default" elevation={1}>
      {/* Same Container width as <main> so header content lines up with the page */}
      <Container maxWidth="md">
        <Toolbar disableGutters>
          <Typography variant="h6" component="h1" noWrap sx={{ flexGrow: 1, minWidth: 0 }}>
            Transcript to Tickets
          </Typography>

          <Tooltip title={nextModeLabel}>
            <IconButton
              onClick={toggleTheme}
              aria-label={nextModeLabel}
              color="inherit"
              edge="end"
            >
              {mode === 'dark' ? <LightModeIcon /> : <DarkModeIcon />}
            </IconButton>
          </Tooltip>
        </Toolbar>
      </Container>
    </AppBar>
  )
}
