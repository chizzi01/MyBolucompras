import React from 'react';
import {
    IoPricetagOutline, IoRestaurantOutline, IoCartOutline, IoCarOutline, IoHomeOutline, IoMedkitOutline,
    IoSchoolOutline, IoGiftOutline, IoAirplaneOutline, IoGameControllerOutline, IoShirtOutline, IoPawOutline,
    IoFitnessOutline, IoFilmOutline, IoCafeOutline, IoWalletOutline, IoHeartOutline, IoBusOutline,
    IoWineOutline, IoFastFoodOutline, IoLeafOutline, IoCashOutline, IoUmbrellaOutline, IoTrailSignOutline,
    IoBarbellOutline, IoManOutline, IoWomanOutline, IoCalendarOutline,
} from 'react-icons/io5';

// Nombres Ionicons guardados por la app mobile en etiquetas[].icono
const ICONS = {
    'pricetag-outline': IoPricetagOutline, 'restaurant-outline': IoRestaurantOutline, 'cart-outline': IoCartOutline,
    'car-outline': IoCarOutline, 'home-outline': IoHomeOutline, 'medkit-outline': IoMedkitOutline,
    'school-outline': IoSchoolOutline, 'gift-outline': IoGiftOutline, 'airplane-outline': IoAirplaneOutline,
    'game-controller-outline': IoGameControllerOutline, 'shirt-outline': IoShirtOutline, 'paw-outline': IoPawOutline,
    'fitness-outline': IoFitnessOutline, 'film-outline': IoFilmOutline, 'cafe-outline': IoCafeOutline,
    'wallet-outline': IoWalletOutline, 'heart-outline': IoHeartOutline, 'bus-outline': IoBusOutline,
    'wine-outline': IoWineOutline, 'fast-food-outline': IoFastFoodOutline, 'leaf-outline': IoLeafOutline,
    'cash-outline': IoCashOutline, 'umbrella-outline': IoUmbrellaOutline, 'trail-sign-outline': IoTrailSignOutline,
    'barbell-outline': IoBarbellOutline, 'man-outline': IoManOutline, 'woman-outline': IoWomanOutline,
    'calendar-outline': IoCalendarOutline,
};

// Badge redondo de color con el ícono de la etiqueta (mismo lenguaje que mobile).
export default function EtiquetaIcon({ icono, color, size = 22 }) {
    const Ico = ICONS[icono] || IoPricetagOutline;
    return (
        <span
            aria-hidden="true"
            style={{
                width: size, height: size, borderRadius: size * 0.34, flexShrink: 0,
                display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
                background: color || 'var(--color-text-muted)', color: '#fff',
            }}
        >
            <Ico size={size * 0.62} />
        </span>
    );
}
