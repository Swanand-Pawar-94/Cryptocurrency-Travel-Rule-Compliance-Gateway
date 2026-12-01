import {
  UNSAFE_LocationContext as LocationContext,
  UNSAFE_NavigationContext as NavigationContext,
  UNSAFE_RouteContext as RouteContext,
} from 'react-router-dom'
import { AuthContext } from '../../../context/AuthContext'
import { ToastContext } from '../../../context/ToastContext'

export default function SphereContextBridge({ navigation, location, route, auth, toast, children }) {
  return <NavigationContext.Provider value={navigation}>
    <LocationContext.Provider value={location}>
      <RouteContext.Provider value={route}>
        <AuthContext.Provider value={auth}>
          <ToastContext.Provider value={toast}>{children}</ToastContext.Provider>
        </AuthContext.Provider>
      </RouteContext.Provider>
    </LocationContext.Provider>
  </NavigationContext.Provider>
}
