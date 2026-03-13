import { create } from 'zustand';

export const useUsers = create((set, get) => ({
 
  usersList: JSON.parse(localStorage.getItem('allUsers')) || [],

 
  addUser: (newUser) => {
    const currentList = get().usersList;
    const updatedList = [...currentList, newUser];
    
   
    localStorage.setItem('allUsers', JSON.stringify(updatedList));
    set({ usersList: updatedList });
  },

 
  checkEmailExists: (email) => {
    const currentList = get().usersList;
    return currentList.some(user => user.email === email);
  }
}));