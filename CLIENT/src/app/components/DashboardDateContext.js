"use client";

import { createContext, useContext } from 'react';

export const DashboardDateContext = createContext({
	selectedDate: '',
	setSelectedDate: () => {},
	mxDate: '',
	setMxDate: () => {},
	mtDate: '',
	setMtDate: () => {},
	activityDate: '',
	setActivityDate: () => {},
	backupDate: '',
	setBackupDate: () => {},
	dateRange: '',
	setDateRange: () => {},
});

export const useDashboardDate = () => useContext(DashboardDateContext);