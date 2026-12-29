/* Every screen address (same as the native app's) → the screen that shows it. Params are read inside each screen with useParams(). */
import { GoogleSetupScreen } from './GoogleSetup';
import { CouponsScreen } from './Coupons';
import { GroupGuideScreen } from './GroupGuide';
import React, { ComponentType } from 'react';
import type { RouteName } from '../nav';
import ExploreScreen from './Explore';
import PetSearchScreen from './PetSearch';
import ChargersScreen from './Chargers';
import BookGuestScreen from './BookGuest';
import ForceSearchScreen from './ForceSearch';
import PlannerScreen, { MyPlacesScreen, PlaceEditScreen, SavedPlanScreen, SavedPlansScreen } from './Planner';
import { GroupJoinScreen, GroupsHub } from './Groups';
import GroupTripScreen from './TripHub';
import { TicketsScreen } from './Tickets';
import TripChatScreen from './TripChat';
import { NotifyPrefsScreen, WalletScreen } from './Wallet';
import TripRunScreen from './TripRun';
import TripsScreen, { BookingScreen } from './Trips';
import AiScreen from './Ai';
import AccountScreen from './Account';
import AuthScreen from './Auth';
import { MyPetsScreen, PetFormScreen, ProfileScreen, SavedPetsScreen } from './Pets';
import NotificationsScreen from './Notifications';
import ReserveScreen from './Reserve';
import PropertyScreen from './Property';
import ServiceScreen, { ServicesScreen } from './Service';
import PetListingScreen from './PetListing';
import PetBookingScreen from './PetBooking';
import { DeleteAccountScreen, PageScreen } from './Pages';
import { BecomeHostScreen, BecomePetHostScreen } from './Join';
import HostKycScreen from './HostKyc';
import HostingScreen, { HostChatsScreen } from './Hosting';
import ListingFormScreen from './ListingForm';
import { HostCheckinScreen } from './HostTools';
import { ChatScreen, ChatTokenScreen, HostChatScreen, MessagesScreen } from './Chat';
import PlaceScreen, { PlacesAllScreen } from './Places';
import OnlineCheckinScreen from './CheckIn';
import { PdfScreen, PetReceiptScreen, PhotoScreen, VideoScreen } from './Viewers';
import { PayScreen, SiteScreen } from './Web';
import { HostAdsScreen, HostMoneyScreen } from './HostMoney';
import { MyServicesScreen } from './MyServices';
import { MyPgHomeScreen, MyPgsScreen, PgRoomsScreen, PgScreen, PgSearchScreen, PgVisitsScreen } from './Pg';
import { PgOwnerRegisterScreen, PgRegisterScreen } from './PgRegister';
import { PgFoodOrderScreen, PgFoodOrdersScreen, PgFoodScreen } from './PgFood';
import { PgLeadScreen, PgShortlistScreen } from './PgMarket';

const SignUpScreen = () => <AuthScreen startSignUp />;

export const SCREENS: Record<RouteName, ComponentType<any>> = {
  'explore': ExploreScreen,
  'pgs?city={city}&q={q}&for={for}': PgSearchScreen,
  'pg/{id}': PgScreen,
  'pgvisits': PgVisitsScreen,
  'mypgs': MyPgsScreen,
  'pgrooms/{id}': PgRoomsScreen,
  'pgshortlist': PgShortlistScreen,
  'pglead?city={city}&area={area}&pg={pg}&for={for}&src={src}': PgLeadScreen,
  'mypg': MyPgHomeScreen,
  'pgregister': PgRegisterScreen,
  'pgfood': PgFoodScreen,
  'pgfoodorders': PgFoodOrdersScreen,
  'pgfoodorder/{ref}': PgFoodOrderScreen,
  'pgownerregister': PgOwnerRegisterScreen,
  'pets': PetSearchScreen,
  'chargers': ChargersScreen,
  'planner': PlannerScreen,
  'tripplans': SavedPlansScreen,
  'groups': GroupsHub,
  'groupguide': GroupGuideScreen,
  'googlereviews': GoogleSetupScreen,
  'coupons': CouponsScreen,
  'group/{id}': GroupTripScreen,
  'tickets?msg={msg}': TicketsScreen,
  'groupchat/{id}': TripChatScreen,
  'groupjoin/{code}': GroupJoinScreen,
  'tripplan/{id}': SavedPlanScreen,
  'wallet': WalletScreen,
  'notifyprefs': NotifyPrefsScreen,
  'triprun/{id}': TripRunScreen,
  'myplaces': MyPlacesScreen,
  'placesall': PlacesAllScreen,
  'placeedit/{id}': PlaceEditScreen,
  'trips': TripsScreen,
  'ai': AiScreen,
  'account': AccountScreen,
  'login': AuthScreen,
  'signup': SignUpScreen,
  'profile': ProfileScreen,
  'notifications': NotificationsScreen,
  'mypets': MyPetsScreen,
  'saved': SavedPetsScreen,
  'reserve': ReserveScreen,
  'property/{kind}/{id}': PropertyScreen,
  'booking/{ref}?paid={paid}&failed={failed}&refund={refund}': BookingScreen,
  'petlisting/{id}': PetListingScreen,
  'petbooking/{ref}?paid={paid}&failed={failed}&refund={refund}': PetBookingScreen,
  'petform/{id}': PetFormScreen,
  'listingform/{kind}?id={id}': ListingFormScreen,
  'page/{slug}': PageScreen,
  'delete-account': DeleteAccountScreen,
  'become-host': BecomeHostScreen,
  'hostkyc': HostKycScreen,
  'become-pet-host': BecomePetHostScreen,
  'hosting': HostingScreen,
  'bookguest?property={property}&check_in={check_in}&check_out={check_out}': BookGuestScreen,
  'force': ForceSearchScreen,
  'site?path={path}&title={title}': SiteScreen,
  'hostcheckin/{id}': HostCheckinScreen,
  'hostchats': HostChatsScreen,
  'hostmoney?paid={paid}': HostMoneyScreen,
  myservices: MyServicesScreen,
  'hostads?ad={ad}': HostAdsScreen,
  'hostchat/{id}': HostChatScreen,
  'messages': MessagesScreen,
  'chatt/{token}': ChatTokenScreen,
  'place/{id}': PlaceScreen,
  'service/{id}': ServiceScreen,
  'services': ServicesScreen,
  'checkin?url={url}': OnlineCheckinScreen,
  'chat/{kind}/{id}': ChatScreen,
  'pdf?url={url}&title={title}': PdfScreen,
  'photo?url={url}&title={title}': PhotoScreen,
  'video?url={url}': VideoScreen,
  'petreceipt/{ref}': PetReceiptScreen,
  'pay': PayScreen,
};
